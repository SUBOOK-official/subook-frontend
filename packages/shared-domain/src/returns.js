export const RETURN_SHIPPING_FEE = 6000;
// 일성월심 패키지는 사이트 반품비와 따로 박스(세트)당 왕복 8,000원. 승인할 때는 DB ilseong_app_settings.return_shipping_fee를 쓴다.
export const ILSEONG_RETURN_SHIPPING_FEE = 8000;
export const RETURN_REASONS = [
  { value: "buyer_remorse", label: "단순변심" },
  { value: "seller_fault", label: "상품 하자·오배송" },
  { value: "not_delivered", label: "미발송·배송 누락 (회수 없음)" },
  { value: "other", label: "기타·별도 협의" },
];
export const RETURN_STATUS_LABELS = {
  requested: "수거·도착 대기", received: "검수 대기", review_hold: "검수 보류",
  approved: "환불 실행 대기", processing: "환불 결과 확인 중", attention: "환불 결과 확인 필요",
  refunded: "환불 완료", cancelled: "반품 종결",
};
export function requiresPhysicalReturn(order) {
  return ["shipping", "delivered", "confirmed", "returned"].includes(order?.status)
    || Boolean(order?.tracking_number || order?.shipping_tracking_number);
}
// 화면의 예상액 전용. 승인액은 DB가 현재 주문·반품 품목으로 다시 계산해 저장한다.
export function getReturnRefundPreview(order, itemIds, reasonCode, requiresReturn = requiresPhysicalReturn(order), ilseongItemIds = []) {
  const items = order?.items ?? [];
  const ids = new Set(itemIds);
  const remaining = Math.max(0, Number(order?.total_amount ?? 0) - Number(order?.refunded_amount ?? 0));
  const isWholeOrder = items.length > 0 && items.every(item => !item.refunded_at && ids.has(item.id))
    && ids.size === items.length && Number(order?.refunded_amount ?? 0) === 0;
  const ilseongSets = ilseongItemIds.filter(id => ids.has(id)).length;
  const roundTripFee = ilseongSets > 0 ? ILSEONG_RETURN_SHIPPING_FEE : RETURN_SHIPPING_FEE;
  const chargesReturn = requiresReturn && reasonCode === "buyer_remorse";
  // 일성월심 두 세트부터는 실제로 온 박스 수를 보고 직접 넣는다(DB admin_review_order_return과 같은 조건)
  const automatic = isWholeOrder && ["buyer_remorse", "seller_fault", "not_delivered"].includes(reasonCode)
    && !(chargesReturn && ilseongSets > 1);
  const deduction = automatic && chargesReturn ? roundTripFee : 0;
  return { automatic, remaining, deduction, amount: automatic ? remaining - deduction : null,
    ilseongSets, maxDeduction: roundTripFee * Math.max(ilseongSets, 1) };
}
export function getBuyerReturnLabel(status) {
  return {
    requested: "반품 접수 · 수거 대기", received: "반품 도착 · 검수 중", review_hold: "반품 상태 확인 중",
    approved: "검수 완료 · 환불 예정", processing: "환불 처리 중", attention: "환불 처리 확인 중", refunded: "반품 환불 완료", cancelled: "반품 접수 종결",
  }[status] ?? null;
}
