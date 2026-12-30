// 나이스페이먼츠 결제창(Server 승인 모델) 연동 헬퍼 — public-web 전용.
//
// 흐름(2026-08-03 개편): createPgCheckoutSession(결제 세션 생성 — 주문·재고 선점 없음)
//   → AUTHNICE.requestPay(결제창 오픈, orderId=세션 번호) → 카드 인증
//   → 나이스페이가 returnUrl(/api/payments/nicepay-return)로 인증 결과를 POST
//   → 서버리스가 finalize RPC로 **그때 주문 생성** → 승인 API + confirm_pg_payment RPC
//   → /order/complete/:id 리다이렉트.
//
// 공식 문서: https://github.com/nicepayments/nicepay-manual (api/payment-window-server.md)
// - PC는 레이어 결제창, 모바일은 페이지 리다이렉트 — 어느 쪽이든 returnUrl POST로 수렴.
// - PC에서 결제창을 닫으면 fnError가 P091(고객 취소)로 불리고, 휴대폰에서 뒤로 가기로 나가면
//   아무 콜백도 오지 않는다. 어느 쪽이든 남는 건 결제 세션뿐이라 주문·입금대기·재고 선점이
//   생기지 않고 장바구니도 유지된다(24시간 뒤 세션 자동 청소).
// - fnError는 결제창 호출 자체가 실패했을 때도 불린다(result.errorMsg). 둘은 lib/paymentCancel.js로 가른다.

import { getAppPaymentScheme } from "./appBridge";
import { toNicepayMethod } from "./easyPay";
import { buildNicepayTaxFreeParams } from "./nicepayTaxFree";

const NICEPAY_JS_URL = "https://pay.nicepay.co.kr/v1/js/";
const SDK_LOAD_TIMEOUT_MS = 10_000;

export const NICEPAY_ENABLED = import.meta.env.VITE_NICEPAY_ENABLED === "true";
export const NICEPAY_CLIENT_KEY = import.meta.env.VITE_NICEPAY_CLIENT_KEY || "";
export const NICEPAY_READY = NICEPAY_ENABLED && Boolean(NICEPAY_CLIENT_KEY);
// 결제창에 면세 금액(taxFreeAmt)을 보낼지. 일반과세 계약(2026-12-21 접수) 키로 바꿀 때 함께 켠다 —
// 옛 계약 키에는 보내지 않는다(기본 꺼짐).
export const NICEPAY_TAX_FREE_ENABLED = import.meta.env.VITE_NICEPAY_TAX_FREE_ENABLED === "true";

let sdkPromise = null;

export function loadNicepaySdk() {
  if (typeof window !== "undefined" && window.AUTHNICE) return Promise.resolve();
  if (sdkPromise) return sdkPromise;
  sdkPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = NICEPAY_JS_URL;
    script.async = true;

    // 10초 타임아웃 — 광고차단/네트워크 끊김으로 onload/onerror 둘 다 안 불리는 케이스 방어
    const timer = window.setTimeout(() => {
      sdkPromise = null;
      reject(new Error("결제 모듈 로드 시간이 초과되었습니다. 네트워크 상태를 확인해 주세요."));
    }, SDK_LOAD_TIMEOUT_MS);

    script.onload = () => {
      window.clearTimeout(timer);
      if (window.AUTHNICE) {
        resolve();
      } else {
        sdkPromise = null;
        reject(new Error("결제 모듈을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요."));
      }
    };
    script.onerror = () => {
      window.clearTimeout(timer);
      sdkPromise = null;
      reject(new Error("결제 모듈을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요."));
    };

    document.head.appendChild(script);
  });
  return sdkPromise;
}

// goodsName은 40바이트 제한(한글 2~3바이트) — 첫 상품명 12자 + "외 N건"으로 보수적으로 자른다.
export function buildNicepayGoodsName(items) {
  const first = (items?.[0]?.title || "수북 교재").slice(0, 12);
  const extra = (items?.length ?? 1) - 1;
  return extra > 0 ? `${first} 외 ${extra}건` : first;
}

export function requestNicepayPay({
  // 주문서에서 고른 결제수단(card/kakao_pay/naver_pay) — 간편결제면 그 결제창이 바로 열린다
  paymentMethod = "card",
  orderNumber,
  amount,
  // 서버가 계산한 결제액 중 면세 금액(결제 세션 응답의 tax_free_amount). 없으면 보내지 않는다.
  taxFreeAmount,
  goodsName,
  buyerName,
  buyerTel,
  buyerEmail,
  onError,
}) {
  if (typeof window === "undefined" || !window.AUTHNICE) {
    throw new Error("결제 모듈이 아직 준비되지 않았어요. 잠시 후 다시 시도해 주세요.");
  }
  window.AUTHNICE.requestPay({
    clientId: NICEPAY_CLIENT_KEY,
    method: toNicepayMethod(paymentMethod),
    orderId: orderNumber,
    amount,
    ...(NICEPAY_TAX_FREE_ENABLED ? buildNicepayTaxFreeParams(amount, taxFreeAmount) : {}),
    goodsName,
    returnUrl: `${window.location.origin}/api/payments/nicepay-return`,
    // 수북 앱 안에서 결제할 때 카드사 앱 인증 뒤 수북 앱으로 돌아오는 주소
    ...(getAppPaymentScheme() ? { appScheme: getAppPaymentScheme() } : {}),
    ...(buyerName ? { buyerName } : {}),
    ...(buyerTel ? { buyerTel } : {}),
    ...(buyerEmail ? { buyerEmail } : {}),
    fnError: (result) => {
      if (onError) onError(result);
    },
  });
}
