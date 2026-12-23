import test from "node:test";
import assert from "node:assert/strict";
import { orderTaxSplitOf } from "./orderTaxSplit.js";

test("저장된 금액을 면세·과세(부가세 포함)로 묶는다", () => {
  assert.deepEqual(
    orderTaxSplitOf({ tax_free_amount: 194178, taxable_supply_amount: 58929, vat_amount: 5893, pg_tax_free_amount: 194178, refunded_tax_free_amount: 0 }),
    { taxFree: 194178, taxable: 64822, vat: 5893, pgTaxFree: 194178, pgMismatch: false, refundedTaxFree: 0 },
  );
});

test("중고 교재만 든 주문은 과세 0원", () => {
  const split = orderTaxSplitOf({ tax_free_amount: 8500, taxable_supply_amount: 0, vat_amount: 0, pg_tax_free_amount: null, refunded_tax_free_amount: 3000 });
  assert.equal(split.taxable, 0);
  assert.equal(split.pgTaxFree, null);
  assert.equal(split.pgMismatch, false);
  assert.equal(split.refundedTaxFree, 3000);
});

test("카드사에 보낸 면세 금액이 저장된 금액과 다르면 표시한다", () => {
  const split = orderTaxSplitOf({ tax_free_amount: 194178, taxable_supply_amount: 58929, vat_amount: 5893, pg_tax_free_amount: 259000 });
  assert.equal(split.pgMismatch, true);
  assert.equal(split.refundedTaxFree, 0);
});

test("금액 칸이 비어 있는 예전 주문은 null", () => {
  assert.equal(orderTaxSplitOf({ tax_free_amount: null, taxable_supply_amount: null, vat_amount: null }), null);
  assert.equal(orderTaxSplitOf(null), null);
  assert.equal(orderTaxSplitOf({}), null);
});
