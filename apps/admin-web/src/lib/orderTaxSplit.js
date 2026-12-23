// 주문에 저장된 결제 당시 과세·면세 금액(2026-12-23부터 저장)을 주문 상세에 보여 줄 값으로 바꾼다.
// 그 전에 들어온 주문은 금액 칸이 비어 있어 null을 돌려준다(아무것도 보여 주지 않는다).

const toAmount = (value) => (value === null || value === undefined || value === "" ? null : Number(value));

/**
 * @returns {{ taxFree: number, taxable: number, vat: number, pgTaxFree: number|null, pgMismatch: boolean, refundedTaxFree: number } | null}
 *   taxable = 과세분(부가세 포함), pgTaxFree = 카드사에 실제로 보낸 면세 금액(안 보냈으면 null)
 */
export function orderTaxSplitOf(row) {
  const taxFree = toAmount(row?.tax_free_amount);
  const supply = toAmount(row?.taxable_supply_amount);
  const vat = toAmount(row?.vat_amount);
  if (![taxFree, supply, vat].every(Number.isInteger)) return null;
  const pgTaxFree = toAmount(row?.pg_tax_free_amount);
  return {
    taxFree,
    taxable: supply + vat,
    vat,
    pgTaxFree: Number.isInteger(pgTaxFree) ? pgTaxFree : null,
    pgMismatch: Number.isInteger(pgTaxFree) && pgTaxFree !== taxFree,
    refundedTaxFree: Number(toAmount(row?.refunded_tax_free_amount) ?? 0),
  };
}

export const ORDER_TAX_SPLIT_COLUMNS =
  "tax_free_amount,taxable_supply_amount,vat_amount,pg_tax_free_amount,refunded_tax_free_amount";
