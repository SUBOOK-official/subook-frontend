// 「일성월심 앱」 › 학습지의 판매 상품 계산. 화면 없이 시험할 수 있게 여기에 둔다.

/** 그 학습지의 상품 코드를 단 수북 상품들(번호 순). */
export function storeProductsOf(storeProducts, code) {
  return (storeProducts || [])
    .filter((item) => item.app_product_code === code)
    .sort((a, b) => Number(a.product_id) - Number(b.product_id));
}

/**
 * 판매 상품을 만들 때의 판매가. 수북의 등록 규칙(_register_compute_price)과 같다:
 * 금액 할인은 정가에서 빼고, 비율 할인은 원 단위로 반올림한다. 값이 모자라면 null.
 */
export function finalPrice({ originalPrice, discountType, discountValue }) {
  const original = Number(originalPrice);
  if (!original) return null;
  if (discountType === "none" || !discountType) return original;
  const value = Number(discountValue);
  if (!value) return null;
  if (discountType === "amount") return original - value;
  if (discountType === "rate") return Math.round((original * (100 - value)) / 100);
  return null;
}

/** 판매 상품을 만들 때 고쳐야 할 것. 없으면 null. */
export function storeProductProblem(form) {
  if (!String(form.title || "").trim()) return "상품 이름을 넣어 주세요.";
  const original = Number(form.originalPrice);
  if (!original) return "정가를 넣어 주세요.";
  if (form.discountType === "amount") {
    const value = Number(form.discountValue);
    if (!value) return "깎을 금액을 넣어 주세요.";
    if (value >= original) return "깎을 금액이 정가보다 작아야 해요.";
  }
  if (form.discountType === "rate") {
    const value = Number(form.discountValue);
    if (!value || value >= 100) return "할인율은 1–99 사이로 넣어 주세요.";
  }
  const quantity = Number(form.quantity);
  if (!quantity) return "재고가 몇 세트인지 넣어 주세요.";
  if (quantity > 5000) return "재고는 한 번에 5000세트까지 만들 수 있어요.";
  if (form.extraOn) {
    const label = String(form.extraLabel || "").trim();
    if (!label) return "추가 구성의 이름을 넣어 주세요.";
    if (label.includes(",")) return "추가 구성의 이름에는 쉼표를 넣을 수 없어요.";
    if (!Number(form.extraPrice)) return "추가 구성의 금액을 넣어 주세요.";
    const extraQuantity = Number(form.extraQuantity);
    if (!extraQuantity) return "추가 구성까지 든 세트가 몇 세트인지 넣어 주세요.";
    if (extraQuantity > 5000) return "재고는 한 번에 5000세트까지 만들 수 있어요.";
  }
  return null;
}

/** 구성(옵션)별 재고를 상품 하나의 가격·재고로 묶는다. 가격은 기본 구성의 것이다. */
export function storeStockOf(entry) {
  const options = entry?.options ?? [];
  const base = options.find((option) => option.label === "") ?? options[0];
  const sum = (key) => options.reduce((total, option) => total + Number(option[key] || 0), 0);
  return {
    price: base?.price ?? null,
    originalPrice: base?.original_price ?? null,
    cover: entry?.cover || null,
    onSale: sum("on_sale"),
    visible: sum("visible"),
    options,
  };
}
