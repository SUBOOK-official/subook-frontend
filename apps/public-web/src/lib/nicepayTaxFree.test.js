import test from "node:test";
import assert from "node:assert/strict";
import { buildNicepayTaxFreeParams } from "./nicepayTaxFree.js";

test("면세 금액이 있으면 결제창 값과 예비필드에 같은 금액을 싣는다", () => {
  assert.deepEqual(buildNicepayTaxFreeParams(259000, 194178), {
    taxFreeAmt: 194178,
    mallReserved: "subookTaxFree:194178",
  });
  // 중고 교재 주문 — 결제액 전부 면세
  assert.deepEqual(buildNicepayTaxFreeParams(21000, 21000), {
    taxFreeAmt: 21000,
    mallReserved: "subookTaxFree:21000",
  });
});

test("면세 0원은 결제창 값 없이 예비필드만(전액 과세로 보냈다는 기록)", () => {
  assert.deepEqual(buildNicepayTaxFreeParams(10000, 0), { mallReserved: "subookTaxFree:0" });
});

test("예비필드에는 큰따옴표가 없고 서버 형식과 맞는다", () => {
  const { mallReserved } = buildNicepayTaxFreeParams(274000, 209178);
  assert.doesNotMatch(mallReserved, /"/);
  assert.match(mallReserved, /^subookTaxFree:[0-9]{1,9}$/);
});

test("값이 없거나 이상하면 아무것도 넣지 않는다", () => {
  for (const [amount, taxFree] of [
    [259000, null],
    [259000, undefined],
    [259000, "194178"],
    [259000, 194178.5],
    [259000, -1],
    [259000, 259001],
    [0, 0],
    [null, 100],
  ]) {
    assert.deepEqual(buildNicepayTaxFreeParams(amount, taxFree), {}, `${amount}/${taxFree}`);
  }
});
