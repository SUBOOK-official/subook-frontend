// 주문서의 간편결제(카카오페이·네이버페이) — 나이스페이 결제창을 해당 수단으로 바로 연다.
//
// 공식 문서: https://github.com/nicepayments/nicepay-manual (api/payment-window-server.md, method 표)
// - kakaopay: 카카오페이(카드 전액 또는 카카오페이머니 전액)
// - naverpayCard: 네이버페이에 등록한 카드로 전액 결제(포인트 이용 불가)
// 상점 계약에 켜진 간편결제는 이 두 가지뿐이다(2026-12-28 결제창 설정으로 확인).
// PAYCO·삼성페이·SSGPAY는 계약에 없어 결제창이 바로 닫힌다(P091) — 계약에 추가된 뒤에만 넣을 것.
//
// id는 orders.payment_method 값과 같다. 결제 세션은 'card'로 만들고, 결제 확정 때
// 서버(confirm_pg_payment)가 나이스페이 승인 응답의 payMethod로 실제 수단을 기록한다.
export const EASY_PAY_METHODS = [
  { id: "kakao_pay", label: "카카오페이", nicepayMethod: "kakaopay" },
  { id: "naver_pay", label: "네이버페이", nicepayMethod: "naverpayCard" },
];

// 전체 공개 스위치. 2026-12-30 공개 — 정식 오픈 전(임시 오픈)이라 승인이 거절되면 false로 바꿔 숨긴다.
// 숨긴 동안에는 `?easypay=1`로 들어온 브라우저 탭에만 버튼을 보여준다(`?easypay=0`으로 해제).
const EASY_PAY_OPEN = true;
const PREVIEW_STORAGE_KEY = "subook-easy-pay-preview";

// ⚠ 페이지 모듈이 lazy라 /order 도착 시점엔 진입 URL의 파라미터가 사라져 있다.
//   App 부트 시점(App.jsx의 side-effect import)에 평가되어야 한다.
function readPreview() {
  try {
    const value = new URLSearchParams(window.location.search).get("easypay");
    if (value === "1") window.sessionStorage.setItem(PREVIEW_STORAGE_KEY, "1");
    if (value === "0") window.sessionStorage.removeItem(PREVIEW_STORAGE_KEY);
    return window.sessionStorage.getItem(PREVIEW_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export const EASY_PAY_VISIBLE = EASY_PAY_OPEN || readPreview();

export function findEasyPayMethod(methodId) {
  return EASY_PAY_METHODS.find((method) => method.id === methodId) ?? null;
}

// 결제수단 → 나이스페이 결제창 method 값. 간편결제가 아니면 카드.
export function toNicepayMethod(methodId) {
  return findEasyPayMethod(methodId)?.nicepayMethod ?? "card";
}

// 결제창(PG)으로 결제하는 수단인지 — 입금 안내가 필요 없는 주문. 값이 없으면 판단하지 않는다.
export function isPgPaymentMethod(methodId) {
  return Boolean(methodId) && methodId !== "bank_transfer";
}
