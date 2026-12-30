import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  makeOnceGuard,
  sanitizeParams,
  setIlseongProductIdsLoader,
  trackBeginCheckout,
  trackBuyClick,
  trackAddToCart,
  trackCheckoutError,
  trackCheckoutFormIncomplete,
  trackEvent,
  trackException,
  trackIlseongBuyClick,
  trackIlseongPackageView,
  trackIlseongViewItem,
  trackPaymentFail,
  trackPurchase,
  trackSelectContent,
  trackViewItem,
} from "./analytics.js";

// gtag 호출을 가로채는 최소 window 스텁 — 모듈은 호출 시점에만 window를 읽는다.
const SUBOOK_PIXEL = "27962792746720705";
const ILSEONG_PIXEL = "1648318823270330";
// 일성월심 판별은 비동기 조회 뒤에 보내므로 대기열을 한 번 비운다.
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

let calls = [];
beforeEach(() => {
  calls = [];
  setIlseongProductIdsLoader(null);
  globalThis.window = {
    location: { origin: "https://subook.kr" },
    gtag: (...args) => {
      calls.push(args);
    },
  };
});

test("sanitizeParams: 빈 값 제거·100자 클램프·camelCase→snake_case", () => {
  const long = "가".repeat(150);
  const out = sanitizeParams({
    uiSurface: "hero",
    empty: "",
    nothing: null,
    missing: undefined,
    longText: long,
    count: 3,
    nan: Number.NaN,
    flag: true,
    items: [{ item_id: "1" }],
    emptyItems: [],
    nested: { a: 1 },
  });
  assert.deepEqual(Object.keys(out).sort(), ["count", "flag", "items", "long_text", "ui_surface"]);
  assert.equal(out.long_text.length, 100);
  assert.equal(out.ui_surface, "hero");
  assert.equal(out.count, 3);
  assert.equal(out.flag, true);
});

test("trackEvent: 이름 규칙 위반은 버리고, 유효하면 정제된 파라미터로 전송", () => {
  trackEvent("Bad-Name", { a: 1 });
  trackEvent("a".repeat(41), { a: 1 });
  assert.equal(calls.length, 0);
  trackEvent("cart_select_all", { uiAction: "select_all", itemCount: 4, note: "" });
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], ["event", "cart_select_all", { ui_action: "select_all", item_count: 4 }]);
});

test("trackException: description 클램프 + fatal 기본 false, extra로 덮어쓰기 가능", () => {
  trackException("product_not_found", { itemId: "42" });
  trackException("boundary_crash", { fatal: true, errorMessage: "boom" });
  assert.deepEqual(calls[0], [
    "event",
    "exception",
    { description: "product_not_found", fatal: false, item_id: "42" },
  ]);
  assert.deepEqual(calls[1], [
    "event",
    "exception",
    { description: "boundary_crash", fatal: true, error_message: "boom" },
  ]);
});

test("trackBuyClick: ui_surface·extra가 표준 파라미터와 함께 실린다", () => {
  trackBuyClick("buy_now", { productId: 7, itemCount: 2, value: 30000, uiSurface: "sticky_bar" });
  const [, name, params] = calls[0];
  assert.equal(name, "buy_click");
  assert.equal(params.buy_type, "buy_now");
  assert.equal(params.item_id, "7");
  assert.equal(params.item_count, 2);
  assert.equal(params.ui_surface, "sticky_bar");
  assert.equal(params.value, 30000);
  assert.equal(params.currency, "KRW");
});

test("결제 기록 분리: 빈칸·고객 취소는 checkout_error와 payment_fail에 섞이지 않는다", () => {
  trackCheckoutFormIncomplete({ field: "recipient_name", message: "수령인 이름을 입력해주세요.", attemptIndex: 2, checkoutType: "guest" });
  assert.deepEqual(calls.pop(), ["event", "checkout_form_incomplete", {
    error_field: "recipient_name", error_message: "수령인 이름을 입력해주세요.", attempt_index: 2, checkout_type: "guest",
  }]);

  trackCheckoutError("pg_open", "결제 요청을 취소하였습니다.[P091]", { pgProvider: "nicepay", checkoutType: "member" });
  assert.deepEqual(calls.pop(), ["event", "checkout_pg_cancel", {
    error_stage: "pg_open", error_message: "결제 요청을 취소하였습니다.[P091]", pg_provider: "nicepay", checkout_type: "member",
  }]);

  trackPaymentFail({ code: "I002", message: "사용자가 결제를 취소하였습니다.", pgProvider: "nicepay" });
  assert.deepEqual(calls.pop(), ["event", "checkout_pg_cancel", {
    error_stage: "pg_return", error_code: "I002", error_message: "사용자가 결제를 취소하였습니다.", pg_provider: "nicepay",
  }]);
  assert.equal(calls.length, 0, "한 번에 하나만 보낸다");
});

test("결제 기록 분리: 진짜 오류와 카드 거절은 원래 이름으로 남는다", () => {
  trackCheckoutError("checkout_session", "TypeError: Load failed", { paymentType: "card_nicepay" });
  assert.deepEqual(calls.pop(), ["event", "checkout_error", {
    error_stage: "checkout_session", error_message: "TypeError: Load failed", payment_type: "card_nicepay",
  }]);
  trackCheckoutError("pg_confirm_network", null, { pgProvider: "toss" });
  assert.deepEqual(calls.pop(), ["event", "checkout_error", { error_stage: "pg_confirm_network", pg_provider: "toss" }]);
  trackPaymentFail({ code: "3012", message: "사용한도초과", pgProvider: "nicepay" });
  assert.deepEqual(calls.pop(), ["event", "payment_fail", { error_code: "3012", error_message: "사용한도초과", pg_provider: "nicepay" }]);
  trackPaymentFail({ code: "ORDER_CONFIRM_FAILED", message: "주문 처리에 실패해 결제를 자동 취소했습니다." });
  assert.equal(calls.pop()[1], "payment_fail");
  assert.equal(calls.length, 0);
});

test("trackPurchase: checkout_type 등 extra 전달, items index 포함", () => {
  trackPurchase({
    transactionId: "ORD-1",
    value: 12000,
    shipping: 3000,
    items: [{ productId: 1, title: "책", price: 9000, quantity: 1, index: 0 }],
    checkoutType: "guest",
  });
  const [, name, params] = calls[0];
  assert.equal(name, "purchase");
  assert.equal(params.transaction_id, "ORD-1");
  assert.equal(params.checkout_type, "guest");
  assert.equal(params.items[0].index, 0);
  assert.equal(params.shipping, 3000);
});

test("Meta: 조회·장바구니 상품 ID 매칭을 유지하고 구매는 브라우저에서 전송하지 않는다", () => {
  const metaCalls = [];
  window.fbq = (...args) => metaCalls.push(args);
  const line = { productId: 2370, bookId: 7085, title: "교재", price: 59000, quantity: 1 };
  trackViewItem(line);
  trackAddToCart([line]);
  trackPurchase({ transactionId: "TEST-ONLY", value: 59000, items: [line] });
  assert.deepEqual(metaCalls.map((call) => call[2]), ["ViewContent", "AddToCart"]);
  for (const [method, pixelId, , params] of metaCalls) {
    assert.equal(method, "trackSingle");
    assert.equal(pixelId, SUBOOK_PIXEL);
    assert.deepEqual(params.content_ids, ["gxav9zwrza"]);
    assert.equal(params.content_type, "product");
    assert.deepEqual(params.contents, [{ id: "gxav9zwrza", quantity: 1, item_price: 59000 }]);
    assert.equal(params.currency, "KRW");
    assert.equal(params.value, 59000);
  }
  assert.ok(calls.every(([, , params]) => params.items[0].item_id === "2370"));
});

test("Meta: 픽셀이 다른 경로로 설치됐더라도 개발 도메인의 전환은 보내지 않는다", () => {
  const metaCalls = [];
  window.fbq = (...args) => metaCalls.push(args);
  window.location.origin = "http://localhost:5183";
  trackViewItem({ productId: 2370, price: 59000, quantity: 1 });
  assert.equal(metaCalls.length, 0);
});

test("Meta: 일성월심 상품이 실린 이벤트만 일성월심 데이터 세트로도 보낸다", async () => {
  const metaCalls = [];
  window.fbq = (...args) => metaCalls.push(args);
  let lookups = 0;
  setIlseongProductIdsLoader(async () => {
    lookups += 1;
    return new Set([3001]);
  });
  trackViewItem({ productId: 2370, title: "중고 교재", price: 59000, quantity: 1 });
  trackViewItem({ productId: 3001, title: "일성월심", price: 259000, quantity: 1 });
  trackBeginCheckout([
    { productId: 3001, title: "일성월심", price: 259000, quantity: 1 },
    { productId: 2370, title: "중고 교재", price: 59000, quantity: 1 },
  ]);
  await flush();
  const sent = metaCalls.map(([method, pixelId, name, params]) => [method, pixelId, name, params.value]);
  assert.deepEqual(sent.filter((call) => call[1] === SUBOOK_PIXEL), [
    ["trackSingle", SUBOOK_PIXEL, "ViewContent", 59000],
    ["trackSingle", SUBOOK_PIXEL, "ViewContent", 259000],
    ["trackSingle", SUBOOK_PIXEL, "InitiateCheckout", 318000],
  ]);
  assert.deepEqual(sent.filter((call) => call[1] === ILSEONG_PIXEL), [
    ["trackSingle", ILSEONG_PIXEL, "ViewContent", 259000],
    ["trackSingle", ILSEONG_PIXEL, "InitiateCheckout", 318000],
  ]);
  assert.equal(lookups, 1);
});

test("Meta: 일성월심 상품 조회가 실패하면 수북 쪽만 보내고 다음 이벤트에서 다시 조회한다", async () => {
  const metaCalls = [];
  window.fbq = (...args) => metaCalls.push(args);
  let lookups = 0;
  setIlseongProductIdsLoader(async () => {
    lookups += 1;
    if (lookups === 1) throw new Error("offline");
    return new Set([3001]);
  });
  const line = { productId: 3001, title: "일성월심", price: 259000, quantity: 1 };
  trackViewItem(line);
  await flush();
  assert.deepEqual(metaCalls.map((call) => call[1]), [SUBOOK_PIXEL]);
  trackViewItem(line);
  await flush();
  assert.deepEqual(metaCalls.map((call) => call[1]), [SUBOOK_PIXEL, SUBOOK_PIXEL, ILSEONG_PIXEL]);
  assert.equal(lookups, 2);
});

test("Meta: 일성월심 전용 페이지의 조회·구매하기는 두 데이터 세트 모두 받는다", () => {
  const metaCalls = [];
  window.fbq = (...args) => metaCalls.push(args);
  trackIlseongPackageView(259000);
  trackIlseongBuyClick({ productId: 3132, optionLabel: "수학 도착편 워크북 포함", quantity: 1, value: 274000 });
  assert.deepEqual(
    metaCalls.map(([method, pixelId, name, params]) => [method, pixelId, name, params.value, params.currency]),
    [
      ["trackSingle", SUBOOK_PIXEL, "ViewContent", 259000, "KRW"],
      ["trackSingle", ILSEONG_PIXEL, "ViewContent", 259000, "KRW"],
      ["trackSingle", SUBOOK_PIXEL, "AddToCart", 274000, "KRW"],
      ["trackSingle", ILSEONG_PIXEL, "AddToCart", 274000, "KRW"],
    ],
  );
  assert.equal(metaCalls[0][3].content_name, "일성월심 8주 패키지");
  // Meta 조회는 GA4로 나가지 않고(GA4는 trackIlseongViewItem), 구매하기는 buy_click 하나로 나간다.
  assert.deepEqual(calls, [["event", "buy_click", {
    buy_type: "buy_now",
    item_id: "3132",
    item_count: 1,
    ui_surface: "ilseong_order_dialog",
    currency: "KRW",
    value: 274000,
    option_label: "수학 도착편 워크북 포함",
  }]]);
});

test("GA4: 일성월심 조회는 주문서와 같은 상품 id로 보내고 Meta로는 보내지 않는다", () => {
  const metaCalls = [];
  window.fbq = (...args) => metaCalls.push(args);
  trackIlseongViewItem({ productId: 3132, title: "일성월심 8주 패키지", price: 259000 });
  // 판매 정보를 못 읽었으면 빈 id 대신 상품 이름만 싣는다.
  trackIlseongViewItem({ productId: null, price: 259000 });
  assert.deepEqual(calls.map(([, name, params]) => [name, params.value, params.items]), [
    ["view_item", 259000, [{ item_id: "3132", item_name: "일성월심 8주 패키지", price: 259000, quantity: 1 }]],
    ["view_item", 259000, [{ item_name: "일성월심 8주 패키지", price: 259000, quantity: 1 }]],
  ]);
  assert.equal(metaCalls.length, 0);
});

test("trackSelectContent: content_id 없으면 생략", () => {
  trackSelectContent("nav", "", { uiSurface: "header_desktop" });
  assert.deepEqual(calls[0], [
    "event",
    "select_content",
    { content_type: "nav", ui_surface: "header_desktop" },
  ]);
});

test("makeOnceGuard: 같은 key는 한 번만 true", () => {
  const once = makeOnceGuard();
  assert.equal(once("a"), true);
  assert.equal(once("a"), false);
  assert.equal(once("b"), true);
  assert.equal(once(), true);
  assert.equal(once(), false);
});

test("window 없는 환경에서는 조용히 no-op", () => {
  delete globalThis.window;
  assert.doesNotThrow(() => trackEvent("cart_open", { uiSurface: "x" }));
});

test("마이페이지 데모 조작은 GA 이벤트로 전송하지 않는다", () => {
  window.location = { origin: "https://subook.kr", pathname: "/mypage", search: "?demo=1" };
  trackEvent("purchase_confirm", { orderId: "demo-order-004" });
  assert.equal(calls.length, 0);
  window.location.search = "";
  trackEvent("tab_change", { tabName: "purchases" });
  assert.equal(calls.length, 1);
});
