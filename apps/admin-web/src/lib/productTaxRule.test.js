import test from "node:test";
import assert from "node:assert/strict";
import { onlyCost, taxRuleProblem, taxSplitOf } from "./productTaxRule.js";

// 일성월심 세트 원가(대표 답변 2026-12-23) — DB 시험(backend/tests/order-tax-split.test.js)과 같은 예시
const GOODS = "17498";
const BOOKS = "57657.6";

test("대표 답변의 예시 금액과 같다", () => {
  assert.deepEqual(taxSplitOf({ price: 259000, taxableCost: GOODS, taxFreeCost: BOOKS }), {
    taxFree: 194178, taxable: 64822, supply: 58929, vat: 5893,
  });
  // 수학 도착편 15,000원이 따로 붙은 274,000원 — 15,000원은 통째로 면세
  assert.deepEqual(taxSplitOf({ price: 274000, taxableCost: GOODS, taxFreeCost: BOOKS, taxFreeExtra: 15000 }), {
    taxFree: 209178, taxable: 64822, supply: 58929, vat: 5893,
  });
  // 도착편이 기본 구성에 든 259,000원 세트
  assert.deepEqual(taxSplitOf({ price: 259000, taxableCost: GOODS, taxFreeCost: "62604.3" }), {
    taxFree: 198096, taxable: 60904, supply: 55367, vat: 5537,
  });
});

test("굿즈가 없으면 전액 면세, 나누어떨어지는 금액에서 1원이 빠지지 않는다", () => {
  assert.deepEqual(taxSplitOf({ price: 30000, taxableCost: "0", taxFreeCost: "9000" }), {
    taxFree: 30000, taxable: 0, supply: 0, vat: 0,
  });
  // 굿즈 10 × 1.1 = 11, 교재 22 → 과세 비율이 정확히 1/3
  assert.equal(taxSplitOf({ price: 300000, taxableCost: "10", taxFreeCost: "22" }).taxable, 100000);
  // DB에서 숫자로 온 원가도 그대로 받는다
  assert.equal(taxSplitOf({ price: 259000, taxableCost: 17498, taxFreeCost: 57657.6 }).taxFree, 194178);
});

test("값이 모자라거나 맞지 않으면 나누지 않는다", () => {
  for (const input of [
    { price: 0, taxableCost: GOODS, taxFreeCost: BOOKS },
    { price: 259000, taxableCost: "", taxFreeCost: BOOKS },
    { price: 259000, taxableCost: GOODS, taxFreeCost: "abc" },
    { price: 259000, taxableCost: "0", taxFreeCost: "0" },
    { price: 259000, taxableCost: "1.234", taxFreeCost: BOOKS },
    { price: 259000, taxableCost: GOODS, taxFreeCost: BOOKS, taxFreeExtra: 300000 },
    { price: 259000, taxableCost: GOODS, taxFreeCost: BOOKS, taxFreeExtra: -1 },
  ]) {
    assert.equal(taxSplitOf(input), null, JSON.stringify(input));
  }
});

test("저장 전 확인", () => {
  const ok = { taxableCost: GOODS, taxFreeCost: BOOKS, taxFreeExtra: "" };
  assert.equal(taxRuleProblem(ok, 259000), null);
  assert.equal(taxRuleProblem({ ...ok, taxFreeExtra: "15000" }, 274000), null);
  assert.match(taxRuleProblem({ ...ok, taxableCost: "" }, 259000), /굿즈 원가/);
  assert.match(taxRuleProblem({ ...ok, taxFreeCost: "" }, 259000), /교재 원가/);
  assert.match(taxRuleProblem({ taxableCost: "0", taxFreeCost: "0", taxFreeExtra: "" }, 259000), /둘 다 0/);
  assert.match(taxRuleProblem({ ...ok, taxFreeExtra: "259000" }, 259000), /판매가보다 작아야/);
  // 판매가를 아직 모르면 금액 비교는 건너뛴다
  assert.equal(taxRuleProblem({ ...ok, taxFreeExtra: "15000" }, null), null);
});

test("원가 입력 칸은 숫자와 소수 둘째 자리까지만", () => {
  assert.equal(onlyCost("57,657.6원"), "57657.6");
  assert.equal(onlyCost("1.2.3"), "1.23");
  assert.equal(onlyCost("12.345"), "12.34");
  assert.equal(onlyCost("abc"), "");
  assert.equal(onlyCost("17498"), "17498");
});
