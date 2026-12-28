import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router-dom";
import { formatCurrency } from "@shared-domain/format";
import { supabase } from "@shared-supabase/publicSupabaseClient";
import { enrichGaOrderItems, isGaPurchaseServerOwned } from "@shared-supabase/gaCheckoutClient";
import ContentContainer from "../components/ContentContainer";
import DepositShareButton from "../components/DepositShareButton";
import PublicFooter from "../components/PublicFooter";
import PublicPageFrame from "../components/PublicPageFrame";
import PublicSiteHeader from "../components/PublicSiteHeader";
import { usePublicAuth } from "../contexts/PublicAuthContext";
import {
  makeOnceGuard,
  trackCopyClick,
  trackEvent,
  trackException,
  trackPurchase,
  trackSelectContent,
} from "../lib/analytics";
import { isPgPaymentMethod } from "../lib/easyPay";
import { usePageMeta } from "../lib/usePageMeta";
import { getOrderAttributionAnalyticsParams } from "../lib/orderAttribution";
import { fetchGuestOrder, readGuestOrderRef } from "../lib/guestOrder";
import {
  BANK_ACCOUNT,
  BANK_HOLDER,
  BANK_NAME,
  PAYMENT_DEADLINE_HOURS,
  buildDepositorName,
} from "../lib/paymentBankInfo";
import "./PublicOrderCompletePage.css";

// ── 실결제 purchase의 브라우저 보조 경로 ────────────────────────────────
// 신규 서버 문맥이 있으면 DB 큐가 전담한다. 문맥 없는 결제만 이 화면에서 보완한다.
// 무통장 미입금은 전송하지 않는다. Meta Purchase는 기존 서버 CAPI가 전담한다.
// 새로고침·재방문 이중 집계는 localStorage 가드로, StrictMode 이중 실행·중복 호출은
// in-flight Set으로 막는다. 발화 전 실패(items 조회 실패 등)는 가드를 남기지 않아
// 다음 방문에서 재시도된다.
const PURCHASE_TRACKED_KEY_PREFIX = "subook:purchase-tracked:";
const purchaseTrackingInFlight = new Set();

function hasTrackedPurchase(key) {
  try {
    return window.localStorage.getItem(PURCHASE_TRACKED_KEY_PREFIX + key) === "1";
  } catch {
    return false;
  }
}

function markTrackedPurchase(key) {
  try {
    window.localStorage.setItem(PURCHASE_TRACKED_KEY_PREFIX + key, "1");
  } catch {
    // localStorage 불가 환경(시크릿 모드 등)이면 세션 내 Set 가드만으로 동작
  }
}

// 공통 발화부 — 결제 완료 주문만, 주문번호 기준 1회. itemLines는 analytics 라인
// ({ productId?, title, optionLabel?, conditionGrade?, price, quantity }) 배열.
// 서버가 맡지 않은 결제만 브라우저에서 보완한다.
async function firePaidPurchaseOnce(orderRow, itemLines, extra = {}) {
  if (!orderRow) return;
  if (orderRow.payment_status !== "paid") return;
  const key = String(orderRow.order_number ?? "");
  if (!key || purchaseTrackingInFlight.has(key) || hasTrackedPurchase(key)) return;
  if (!Array.isArray(itemLines) || itemLines.length === 0) return;
  purchaseTrackingInFlight.add(key);
  try {
  const serverOwned = await isGaPurchaseServerOwned({ client: supabase, orderNumber: key, guestPhone: extra.checkoutType === "guest" ? readGuestOrderRef()?.phone : null });
  if (serverOwned) { markTrackedPurchase(key); return; }
  const enrichedItems = await enrichGaOrderItems(supabase, itemLines);
  if (typeof window.gtag !== "function") return;
  const netValue = Math.max(0, Number(orderRow.total_amount) - Number(orderRow.shipping_fee || 0));
  const itemSubtotal = enrichedItems.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0);
  const couponDiscount = Number(orderRow.coupon_discount_amount);
  trackPurchase({
    transactionId: key,
    value: netValue,
    shipping: orderRow.shipping_fee,
    items: enrichedItems.map((item) => ({ ...item, price: itemSubtotal > 0 ? Math.round(Number(item.price) * netValue / itemSubtotal * 1e6) / 1e6 : 0 })),
    // 결제 수단·회원 구분·쿠폰 할인액 (쿠폰 코드는 보내지 않는다)
    paymentType: orderRow.payment_method,
    collectionSource: "browser_paid",
    ...(Number.isFinite(couponDiscount) ? { discountAmount: couponDiscount } : {}),
    ...getOrderAttributionAnalyticsParams(),
    ...extra,
  });
  markTrackedPurchase(key);
  } catch { trackException("purchase_tracking_retry_needed", { errorReason: "client_fallback_failed" }); }
  finally { purchaseTrackingInFlight.delete(key); }
}

// 회원 주문은 RLS로 order_items를 조회한다. 게스트는 본인 확인 RPC의 품목을 쓴다.
async function trackMemberPaidPurchase(orderId, orderRow) {
  if (!orderId || !supabase || !orderRow) return;
  if (orderRow.payment_status !== "paid") return;
  const key = String(orderRow.order_number ?? "");
  if (!key || purchaseTrackingInFlight.has(key) || hasTrackedPurchase(key)) return;

  const { data: items, error } = await supabase
    .from("order_items")
    .select("product_id, title, option_label, condition_grade, quantity, unit_price")
    .eq("order_id", orderId);
  if (error) return;

  firePaidPurchaseOnce(
    orderRow,
    (items ?? []).map((item) => ({
      productId: item.product_id,
      title: item.title,
      optionLabel: item.option_label,
      conditionGrade: item.condition_grade,
      price: item.unit_price,
      quantity: item.quantity,
    })),
    { checkoutType: "member" },
  );
}

// "MM/DD HH:mm" 한국 시각 포맷
function formatDeadline(createdAtIso) {
  if (!createdAtIso) return "";
  try {
    const created = new Date(createdAtIso);
    const deadline = new Date(created.getTime() + PAYMENT_DEADLINE_HOURS * 60 * 60 * 1000);
    const formatter = new Intl.DateTimeFormat("ko-KR", {
      timeZone: "Asia/Seoul",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    return formatter.format(deadline);
  } catch {
    return "";
  }
}

// 입금 마감까지 남은 시간을 1초마다 재계산해 "H시간 MM분 SS초 남음" 형태로 반환.
// 마감이 지나면 null. createdAt이 없거나 이미 결제완료/취소면 동작 안 함.
function usePaymentCountdown(createdAtIso, active) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active || !createdAtIso) return undefined;
    const tick = () => setNow(Date.now());
    tick();
    const intervalId = window.setInterval(tick, 1000);
    return () => window.clearInterval(intervalId);
  }, [createdAtIso, active]);
  if (!active || !createdAtIso) return null;
  try {
    const deadlineMs = new Date(createdAtIso).getTime() + PAYMENT_DEADLINE_HOURS * 60 * 60 * 1000;
    const remainingMs = deadlineMs - now;
    if (remainingMs <= 0) return { expired: true, label: "" };
    const totalSeconds = Math.floor(remainingMs / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const pad = (n) => String(n).padStart(2, "0");
    const label = hours > 0 ? `${hours}시간 ${pad(minutes)}분 ${pad(seconds)}초 남음` : `${pad(minutes)}분 ${pad(seconds)}초 남음`;
    return { expired: false, label, urgent: hours === 0 && minutes < 30 };
  } catch {
    return null;
  }
}

// copyTarget: order_number / bank_account / deposit_amount / depositor_name
// (GA4에는 무엇을 복사했는지만 보내고 값 자체는 절대 보내지 않는다)
function CopyButton({ value, ariaLabel, copyTarget }) {
  const [copied, setCopied] = useState(false);

  const onCopy = async () => {
    if (!value) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const t = document.createElement("textarea");
        t.value = value;
        document.body.appendChild(t);
        t.select();
        document.execCommand("copy");
        t.remove();
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
      trackCopyClick(copyTarget, "order_complete", "ok");
    } catch {
      // ignore
      trackCopyClick(copyTarget, "order_complete", "fail");
    }
  };

  return (
    <button
      aria-label={ariaLabel}
      className="order-complete-card__copy-btn"
      onClick={onCopy}
      type="button"
    >
      {copied ? "복사됨" : "복사"}
    </button>
  );
}

function PublicOrderCompletePage() {
  usePageMeta({ title: "주문 완료", noindex: true });
  const location = useLocation();
  const { orderId } = useParams();
  const { hasSession, isLoading: authLoading } = usePublicAuth();

  // location.state는 fallback. 새로고침 시 사라지므로 RPC로 재조회.
  const initial = location.state ?? {};
  // 비회원 주문 참조 (2026-08-03): 주문 페이지가 sessionStorage에 보관한 주문번호+휴대폰.
  // 카드 결제는 서버 303 리다이렉트로 돌아와 state가 없으므로 이 참조가 유일한 복원 수단이다.
  const [guestRef] = useState(() => readGuestOrderRef());
  const isGuestView = Boolean(initial.guest) || (!initial.orderNumber && Boolean(guestRef));
  const [order, setOrder] = useState({
    orderNumber: initial.orderNumber ?? null,
    totalAmount: initial.totalAmount ?? null,
    itemCount: initial.itemCount ?? null,
    recipientName: initial.recipientName ?? null,
    status: initial.status ?? null,
    paymentStatus: initial.paymentStatus ?? null,
    paymentMethod: initial.paymentMethod ?? null,
    createdAt: initial.createdAt ?? null,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  // 카운트다운은 early return 이전에 호출해야 rules-of-hooks 준수. 활성화는 결제 미완료일 때만.
  const isPaid =
    order.paymentStatus === "paid" ||
    (order.status && order.status !== "pending" && order.status !== "cancelled");
  const isCancelled = order.status === "cancelled";
  // 카드(PG) 주문: 입금 안내·"입금 확인" 카피가 전부 무통장 전제라 분기한다.
  const isPgOrder = isPgPaymentMethod(order.paymentMethod);
  const countdown = usePaymentCountdown(order.createdAt, !isPaid && !isCancelled && !isPgOrder);

  useEffect(() => {
    if (authLoading) return;
    if (!hasSession) {
      // 비회원 주문: sessionStorage 참조(주문번호+휴대폰)로 조회 RPC 복원.
      // 카드 결제 복귀(서버 303, state 없음)와 무통장 완료 후 새로고침 둘 다 이 경로다.
      if (guestRef?.orderNumber && guestRef?.phone) {
        let cancelled = false;
        (async () => {
          const { data } = await fetchGuestOrder(guestRef.orderNumber, guestRef.phone);
          if (cancelled) return;
          if (data?.found && data.order) {
            setOrder({
              orderNumber: data.order.order_number,
              totalAmount: data.order.total_amount,
              itemCount: data.order.item_count,
              recipientName: data.order.shipping_recipient_name,
              status: data.order.status,
              paymentStatus: data.order.payment_status,
              paymentMethod: data.order.payment_method,
              createdAt: data.order.created_at,
              itemTitles: (data.items ?? []).map((item) => item.title),
            });
            // 게스트 카드 결제 완료: GA4 purchase. Meta Purchase는 서버가 전담한다. 조회 RPC가 items를 함께
            // 반환하므로 추가 조회 없이 발화한다 (product_id 포함 — 카탈로그 매칭).
            firePaidPurchaseOnce(
              data.order,
              (data.items ?? []).map((item) => ({
                productId: item.product_id,
                title: item.title,
                optionLabel: item.option_label,
                conditionGrade: item.condition_grade,
                price: item.unit_price,
                quantity: item.quantity,
              })),
              { checkoutType: "guest" },
            );
          } else {
            // GA4 exception — 게스트 주문 복원 실패(카드 인증 실패로 주문 미생성 등).
            // 화면은 state fallback으로 계속 뜨지만 계측상은 "복원 실패"로 남긴다.
            trackException("guest_order_restore_failed");
          }
          // 조회 실패(카드 인증 실패로 주문 미생성 등)는 state fallback 그대로 표시
          setIsLoading(false);
        })();
        return () => {
          cancelled = true;
        };
      }
      // 비로그인 진입 시 fallback state라도 있으면 그대로 표시
      setIsLoading(false);
      return;
    }
    if (!orderId || !supabase) {
      setIsLoading(false);
      return;
    }

    let cancelled = false;

    (async () => {
      const { data, error } = await supabase
        .from("orders")
        .select(
          "id, order_number, total_amount, shipping_fee, coupon_discount_amount, item_count, status, payment_status, payment_method, created_at, shipping_recipient_name",
        )
        .eq("id", orderId)
        .maybeSingle();

      if (cancelled) return;

      if (error) {
        // GA4 exception — 주문 조회 실패 (결제는 끝났는데 완료 화면이 비는 구간)
        trackException("order_complete_fetch_failed", { errorMessage: error.message });
        setErrorMessage("주문 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.");
        setIsLoading(false);
        return;
      }
      if (!data) {
        // GA4 exception — 주문 없음/권한 없음 (다른 계정 로그인·잘못된 링크)
        trackException("order_complete_not_found");
        setErrorMessage("주문을 찾을 수 없거나 접근 권한이 없습니다.");
        setIsLoading(false);
        return;
      }

      setOrder({
        orderNumber: data.order_number,
        totalAmount: data.total_amount,
        itemCount: data.item_count,
        recipientName: data.shipping_recipient_name,
        status: data.status,
        paymentStatus: data.payment_status,
        paymentMethod: data.payment_method,
        createdAt: data.created_at,
      });
      setIsLoading(false);

      // 서버 문맥 없는 실결제의 GA 보완. 미입금은 내부에서 no-op.
      trackMemberPaidPurchase(orderId, data);

      // 부모님께 보내는 문장에 넣을 상품명. 못 읽으면 상품명 없이 보낸다.
      if (data.status === "pending" && !isPgPaymentMethod(data.payment_method)) {
        const { data: items } = await supabase.from("order_items").select("title").eq("order_id", orderId).order("id");
        if (!cancelled && items?.length) {
          setOrder((current) => ({ ...current, itemTitles: items.map((item) => item.title) }));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authLoading, hasSession, orderId, guestRef]);

  // ── GA4 노출 계측 — 완료 화면이 실제로 그려진 뒤 1회씩 ──────────────────────
  const impressionGuardRef = useRef(makeOnceGuard());
  useEffect(() => {
    if (isLoading || errorMessage) return;
    const key = String(order.orderNumber ?? orderId ?? "unknown");
    const checkoutType = isGuestView ? "guest" : "member";
    // 주문완료 화면 노출 — purchase(카드)·주문생성(무통장) 대비 실제 도달률
    if (impressionGuardRef.current(`view:${key}`)) {
      trackEvent("order_complete_view", {
        paymentType: order.paymentMethod || "unknown",
        checkoutType,
        isPaid: Boolean(isPaid),
        isCancelled: Boolean(isCancelled),
        ...(order.itemCount != null ? { itemCount: Number(order.itemCount) } : {}),
        ...(order.totalAmount != null ? { value: Number(order.totalAmount) } : {}),
      });
    }
    // 카드 결제 미완료 안내 노출 — 결제창 이탈이 완료 화면까지 온 케이스
    if (
      !isPaid &&
      !isCancelled &&
      isPgOrder &&
      impressionGuardRef.current(`incomplete:${key}`)
    ) {
      trackEvent("payment_incomplete_shown", { paymentType: order.paymentMethod, checkoutType });
    }
    // 무통장 입금 계좌 안내 노출 — 입금 안내를 실제로 본 주문 수
    if (
      !isPaid &&
      !isCancelled &&
      !isPgOrder &&
      impressionGuardRef.current(`bank:${key}`)
    ) {
      trackEvent("bank_info_shown", {
        uiSurface: "order_complete",
        checkoutType,
        ...(order.totalAmount != null ? { value: Number(order.totalAmount) } : {}),
      });
    }
  }, [
    isLoading,
    errorMessage,
    order.orderNumber,
    order.paymentMethod,
    order.itemCount,
    order.totalAmount,
    orderId,
    isGuestView,
    isPaid,
    isCancelled,
    isPgOrder,
  ]);

  // 입금 마감 상태 전환(임박·경과) 1회씩 — 카운트다운이 실제로 압박이 되는 시점 관찰
  useEffect(() => {
    if (!countdown) return;
    const key = String(order.orderNumber ?? orderId ?? "unknown");
    const state = countdown.expired ? "expired" : countdown.urgent ? "urgent" : null;
    if (!state) return;
    if (!impressionGuardRef.current(`deadline:${state}:${key}`)) return;
    trackEvent("payment_deadline_state", { state });
  }, [countdown, order.orderNumber, orderId]);

  // 로그인 요구 리다이렉트 — 결제 직후 세션 만료로 입금 안내를 못 본 케이스
  const loginRequiredTrackedRef = useRef(false);
  useEffect(() => {
    if (loginRequiredTrackedRef.current) return;
    if (authLoading || hasSession || order.orderNumber || guestRef) return;
    loginRequiredTrackedRef.current = true;
    trackEvent("order_complete_login_required", { hasGuestRef: false });
  }, [authLoading, hasSession, order.orderNumber, guestRef]);

  // 비로그인 + 주문 정보도 못 가져온 케이스: 결제 직후 세션이 만료된 사용자가
  // 입금 안내(계좌번호/입금자명)를 못 보면 입금만 보내고 매칭 실패 → 24시간 자동 취소
  // 위험이 있다. 로그인 화면으로 보내되 notice로 다음 동선을 명시한다.
  // 비회원 참조(guestRef)가 있으면 위 effect가 조회 RPC로 복원 중이므로 보내지 않는다.
  if (!authLoading && !hasSession && !order.orderNumber && !guestRef) {
    return (
      <Navigate
        replace
        state={{
          from: { pathname: `/order/complete/${orderId ?? ""}` },
          notice:
            "주문 정보를 확인하려면 로그인이 필요합니다. 회원 주문은 마이페이지 > 주문내역에서, 비회원 주문은 하단의 비회원 주문 조회에서 확인할 수 있습니다.",
        }}
        to="/login"
      />
    );
  }

  const { orderNumber, totalAmount, itemCount, recipientName, createdAt } = order;
  const depositorName = buildDepositorName(recipientName, orderNumber);
  const bankAccountPlain = BANK_ACCOUNT.replace(/-/g, "");
  const deadlineLabel = formatDeadline(createdAt);

  return (
    <PublicPageFrame>
      <div className="order-complete-page">
        <PublicSiteHeader />

        <ContentContainer as="section" className="order-complete-content">
          <div className="order-complete-card">
            {isLoading ? (
              <div className="order-complete-card__loading" role="status" aria-live="polite">
                <span className="public-auth-spinner" aria-hidden="true" />
                <p>주문 정보를 불러오는 중...</p>
              </div>
            ) : errorMessage ? (
              <div className="order-complete-card__error" role="alert">
                <p>{errorMessage}</p>
                <Link className="order-complete-card__btn order-complete-card__btn--primary" to="/mypage">
                  마이페이지로
                </Link>
              </div>
            ) : (
              <>
                <div className="order-complete-card__icon" aria-hidden="true">
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
                    <path d="M5 13l4 4L19 7" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <h1 className="order-complete-card__title">
                  {isCancelled ? "주문이 취소되었습니다" : "주문이 완료되었습니다"}
                </h1>
                <p className="order-complete-card__subtitle">
                  {isCancelled
                    ? "취소된 주문입니다."
                    : isPaid
                      ? isPgOrder
                        ? "결제가 완료되었어요. 곧 발송 처리됩니다."
                        : "입금이 확인되었어요. 곧 발송 처리됩니다."
                      : isPgOrder
                        ? "결제가 완료되지 않은 주문이에요."
                        : "입금 확인 후 순차적으로 발송됩니다"}
                </p>

                <div className="order-complete-card__details">
                  {orderNumber && (
                    <div className="order-complete-card__row">
                      <span>주문번호</span>
                      <span className="order-complete-card__value order-complete-card__value--with-copy">
                        {orderNumber}
                        {isGuestView ? (
                          <CopyButton
                            ariaLabel="주문번호 복사"
                            copyTarget="order_number"
                            value={orderNumber}
                          />
                        ) : null}
                      </span>
                    </div>
                  )}
                  {itemCount != null && (
                    <div className="order-complete-card__row">
                      <span>주문 상품</span>
                      <span>{itemCount}개</span>
                    </div>
                  )}
                  {totalAmount != null && (
                    <div className="order-complete-card__row">
                      <span>결제 금액</span>
                      <span className="order-complete-card__value">{formatCurrency(totalAmount)}</span>
                    </div>
                  )}
                </div>

                {!isPaid && !isCancelled && isPgOrder ? (
                  <div className="order-complete-card__bank-info">
                    <p className="order-complete-card__bank-title">결제 미완료 안내</p>
                    <p className="order-complete-card__bank-hint">
                      결제창이 닫혔거나 결제에 실패했어요. 이 주문은 24시간 후 자동 취소되며,
                      다시 구매하시려면 마이페이지에서 취소 후 새로 주문해 주세요.
                    </p>
                  </div>
                ) : null}

                {!isPaid && !isCancelled && !isPgOrder ? (
                  <div className="order-complete-card__bank-info">
                    <p className="order-complete-card__bank-title">입금 계좌 안내</p>

                    <div className="order-complete-card__bank-row">
                      <div>
                        <p className="order-complete-card__bank-account">
                          {BANK_NAME} {BANK_ACCOUNT}
                        </p>
                        <p className="order-complete-card__bank-holder">예금주: {BANK_HOLDER}</p>
                      </div>
                      <CopyButton
                        ariaLabel="계좌번호 복사"
                        copyTarget="bank_account"
                        value={bankAccountPlain}
                      />
                    </div>

                    {totalAmount != null && (
                      <div className="order-complete-card__bank-row">
                        <div>
                          <p className="order-complete-card__bank-label">입금 금액</p>
                          <p className="order-complete-card__bank-amount">{formatCurrency(totalAmount)}</p>
                        </div>
                        <CopyButton
                          ariaLabel="입금 금액 복사"
                          copyTarget="deposit_amount"
                          value={String(totalAmount)}
                        />
                      </div>
                    )}

                    {depositorName && (
                      <div className="order-complete-card__bank-row order-complete-card__bank-row--highlight">
                        <div>
                          <p className="order-complete-card__bank-label">입금자명 (필수)</p>
                          <p className="order-complete-card__bank-depositor">{depositorName}</p>
                          <p className="order-complete-card__bank-hint">
                            본인 성함 + 주문번호 마지막 4자리. 다르게 입력하면 입금 확인이 늦어질 수 있습니다.
                          </p>
                        </div>
                        <CopyButton
                          ariaLabel="입금자명 복사"
                          copyTarget="depositor_name"
                          value={depositorName}
                        />
                      </div>
                    )}

                    {totalAmount != null && !countdown?.expired ? (
                      <DepositShareButton order={order} surface="order_complete" />
                    ) : null}

                    <p
                      aria-live="polite"
                      className={`order-complete-card__bank-notice ${
                        countdown?.urgent ? "order-complete-card__bank-notice--urgent" : ""
                      }`}
                    >
                      ⏰ {countdown && !countdown.expired ? (
                        <>
                          <strong>{countdown.label}</strong>
                          {deadlineLabel ? <> · {deadlineLabel}까지</> : null}
                          . 미입금 시 주문이 자동 취소됩니다.
                        </>
                      ) : countdown?.expired ? (
                        <>
                          <strong>입금 예정 시간이 지났어요.</strong> 아직 입금 전이라면 곧 자동 취소될 수 있으니 서둘러 입금해 주세요. 이미 입금하셨다면 확인까지 잠시만 기다려 주세요.
                        </>
                      ) : deadlineLabel ? (
                        <>
                          <strong>{deadlineLabel}까지</strong> 입금해주세요. 미입금 시 주문이 자동 취소됩니다.
                        </>
                      ) : (
                        <>
                          주문 후 <strong>{PAYMENT_DEADLINE_HOURS}시간 이내</strong>에 입금해주세요. 미입금 시 주문이 자동 취소됩니다.
                        </>
                      )}
                    </p>
                  </div>
                ) : null}

                {/* 비회원: 주문번호가 유일한 조회 열쇠 */}
                {isGuestView && orderNumber ? (
                  <p className="order-complete-card__guest-hint">
                    <strong>주문번호</strong>는 비회원 주문 조회에 필요합니다. 꼭 보관해 주세요.
                  </p>
                ) : null}

                {/* GA4 select_content — 주문완료 후 다음 동선(내역 확인 vs 쇼핑 복귀) */}
                <div className="order-complete-card__actions">
                  {isGuestView ? (
                    <Link
                      className="order-complete-card__btn order-complete-card__btn--primary"
                      onClick={() => trackSelectContent("order_complete_cta", "guest_lookup")}
                      to="/order/lookup"
                    >
                      비회원 주문 조회
                    </Link>
                  ) : (
                    <Link
                      className="order-complete-card__btn order-complete-card__btn--primary"
                      onClick={() => trackSelectContent("order_complete_cta", "mypage")}
                      to="/mypage"
                    >
                      주문 내역 확인
                    </Link>
                  )}
                  <Link
                    className="order-complete-card__btn order-complete-card__btn--secondary"
                    onClick={() => trackSelectContent("order_complete_cta", "continue_shopping")}
                    to="/"
                  >
                    쇼핑 계속하기
                  </Link>
                </div>
              </>
            )}
          </div>
        </ContentContainer>

        <PublicFooter />
      </div>
    </PublicPageFrame>
  );
}

export default PublicOrderCompletePage;
