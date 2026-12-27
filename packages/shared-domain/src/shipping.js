// 배송비 정책 — 웹(public-web)과 앱(mobile)의 표시 기준(source of truth).
// ⚠️ 실제 청구는 백엔드 create_order(v_free_shipping_threshold = 50000)가 결정하므로
// 표시값은 반드시 백엔드와 일치해야 한다. 기준 변경 시 백엔드·환불정책 문구와 함께 조정할 것.
// 2026-07-07 운영 확정: 3,500 → 3,000원 (백엔드 20260707110000 마이그레이션과 동시 변경)
export const SHIPPING_FEE = 3000;
export const FREE_SHIPPING_THRESHOLD = 50000;

// 일성월심 패키지는 사이트 배송비 규칙과 따로 간다: 금액·수량과 상관없이 주문당 한 번(도서산간 추가비는 별도).
// 실제 청구는 ilseong_app_settings.shipping_fee가 결정한다.
export const ILSEONG_SHIPPING_FEE = 3500;

export function calculateShippingFee(subtotal) {
  return subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
}
