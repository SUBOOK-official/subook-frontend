// 상품의 과세·면세 원가(product_tax_rules)로 판매가를 나누는 계산. 화면 없이 시험할 수 있게 여기에 둔다.
// DB의 product_taxable_amount(주문·환불이 실제로 쓰는 계산)와 같은 식이다 — 한쪽을 바꾸면 같이 바꾼다.
//   과세분(부가세 포함) = ⌊ (판매가 − 통째로 면세인 금액) × 굿즈 원가×1.1 ÷ (교재 원가 + 굿즈 원가×1.1) ⌋
//   부가세 = 과세분 ÷ 11 반올림, 면세 = 판매가 − 과세분

/** "57657.6" → 5765760n (1/100원 단위 정수). 숫자가 아니거나 소수 셋째 자리가 있으면 null. */
function toHundredths(value) {
  const text = String(value ?? "").trim();
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(text)) return null;
  const [whole, fraction = ""] = text.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
}

/** 원가 입력 칸: 숫자와 소수점 하나, 소수 둘째 자리까지만 남긴다. */
export function onlyCost(text) {
  const cleaned = String(text ?? "").replace(/[^\d.]/g, "");
  const [whole, ...rest] = cleaned.split(".");
  const head = whole.slice(0, 10);
  return rest.length ? `${head}.${rest.join("").slice(0, 2)}` : head;
}

/**
 * 판매가를 면세·과세로 나눈다. 값이 모자라거나 맞지 않으면 null.
 * @returns {{ taxFree: number, taxable: number, supply: number, vat: number } | null}
 */
export function taxSplitOf({ price, taxableCost, taxFreeCost, taxFreeExtra = 0 }) {
  const total = Number(price);
  const extra = Number(taxFreeExtra || 0);
  const taxableHundredths = toHundredths(taxableCost);
  const taxFreeHundredths = toHundredths(taxFreeCost);
  if (!Number.isInteger(total) || total <= 0 || !Number.isInteger(extra) || extra < 0 || extra > total) return null;
  if (taxableHundredths === null || taxFreeHundredths === null) return null;
  const denominator = taxFreeHundredths * 10n + taxableHundredths * 11n;
  if (denominator === 0n) return null;
  const taxable = Number((BigInt(total - extra) * taxableHundredths * 11n) / denominator);
  const vat = Math.floor((2 * taxable + 11) / 22);
  return { taxFree: total - taxable, taxable, supply: taxable - vat, vat };
}

/** 원가를 저장하기 전에 고쳐야 할 것. 없으면 null. */
export function taxRuleProblem({ taxableCost, taxFreeCost, taxFreeExtra }, price) {
  const taxable = toHundredths(taxableCost);
  const taxFree = toHundredths(taxFreeCost);
  if (taxable === null) return "굿즈 원가를 숫자로 넣어 주세요. 굿즈가 없으면 0을 넣어요.";
  if (taxFree === null) return "교재 원가를 숫자로 넣어 주세요.";
  if (taxable + taxFree === 0n) return "굿즈 원가와 교재 원가가 둘 다 0일 수는 없어요.";
  const extra = String(taxFreeExtra ?? "").trim() === "" ? 0 : Number(taxFreeExtra);
  if (!Number.isInteger(extra) || extra < 0) return "따로 면세인 금액은 0 이상의 숫자로 넣어 주세요.";
  if (Number.isInteger(Number(price)) && Number(price) > 0 && extra >= Number(price)) {
    return "따로 면세인 금액이 판매가보다 작아야 해요.";
  }
  return null;
}
