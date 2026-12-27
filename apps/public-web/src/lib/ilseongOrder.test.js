import test from "node:test";
import assert from "node:assert/strict";
import {
  formatOpensAt, ilseongOrderItem, ilseongOrderLines, ilseongOrderPath, isSalePeriod,
  parseIlseongOffer, parseIlseongOrder, recallIlseongOrder, rememberIlseongOrder,
} from "./ilseongOrder.js";

const response = {
  state: "on_sale", product_id: 2501, title: "일성월심 8주 패키지", opens_at: null, shipping_fee: 3500,
  options: [
    { option: "", book_id: 9001, price: 259000, original_price: 784000, stock: 5 },
    { option: "수학 도착편 워크북 포함", book_id: 9101, price: 274000, original_price: 799000, stock: 2 },
  ],
};

test("회원가입과 소셜 로그인 후에도 수량과 도착편 선택이 유지된다", () => {
  for (const quantity of [1, 2, 99]) {
    for (const workbook of [false, true]) {
      const callback = new URLSearchParams(`next=${encodeURIComponent(ilseongOrderPath(quantity, workbook))}`);
      assert.deepEqual(parseIlseongOrder(callback.get("next")), { quantity, workbook });
    }
  }
});

test("일반 주문, 잘못된 수량, 가격이나 외부 주소가 섞인 경로는 일성월심 주문으로 복원하지 않는다", () => {
  for (const path of [
    null, undefined, { pathname: "/order" }, "/order", "/cart",
    "/order?ilseong=0&workbook=0", "/order?ilseong=100&workbook=1",
    "/order?ilseong=1&workbook=2", "/order?ilseong=1&workbook=1&price=1",
    "//example.com/order?ilseong=1&workbook=1",
  ]) {
    assert.equal(parseIlseongOrder(path), null);
  }
});

test("주문서에는 서버가 준 상품·가격을 쓰고, 세트 수만큼 나눠 보낸다", () => {
  const offer = parseIlseongOffer(response);
  assert.equal(offer.shippingFee, 3500);
  const { item } = ilseongOrderItem(offer, { quantity: 3, workbook: false });
  assert.deepEqual([item.bookId, item.productId, item.price, item.originalPrice, item.quantity, item.optionLabel],
    [9001, 2501, 259000, 784000, 3, "기본 세트"]);
  assert.deepEqual(ilseongOrderLines([item]), { bookIds: [9001, 9001, 9001], quantities: [1, 1, 1] });
  const withWorkbook = ilseongOrderItem(offer, { quantity: 1, workbook: true }).item;
  assert.deepEqual([withWorkbook.bookId, withWorkbook.price, withWorkbook.optionLabel], [9101, 274000, "수학 도착편 워크북 포함"]);
});

test("고른 구성이 모자라거나 팔고 있지 않으면 주문서를 만들지 않는다", () => {
  const offer = parseIlseongOffer(response);
  assert.deepEqual(ilseongOrderItem(offer, { quantity: 3, workbook: true }), { stock: 2, item: null });
  const baseOnly = parseIlseongOffer({ ...response, options: response.options.slice(0, 1) });
  assert.deepEqual(ilseongOrderItem(baseOnly, { quantity: 1, workbook: true }), { stock: 0, item: null });
  assert.equal(parseIlseongOffer({ ...response, options: [{ ...response.options[0], stock: 0 }] }).base, null);
  for (const state of ["scheduled", "sold_out", "closed"]) {
    assert.equal(ilseongOrderItem(parseIlseongOffer({ ...response, state }), { quantity: 1, workbook: false }).item, null);
  }
  assert.ok(ilseongOrderItem(parseIlseongOffer({ ...response, state: "preview" }), { quantity: 1, workbook: false }).item);
  assert.equal(ilseongOrderItem(null, { quantity: 1, workbook: false }).item, null);
});

test("알 수 없는 응답은 판매 정보로 쓰지 않고, 배송비가 비면 비운 채로 둔다", () => {
  for (const data of [null, undefined, {}, [], { state: "open" }]) assert.equal(parseIlseongOffer(data), null);
  const closed = parseIlseongOffer({ state: "closed", shipping_fee: null, options: null });
  assert.deepEqual([closed.canOrder, closed.shippingFee, closed.base, closed.workbook, closed.opensAt], [false, null, null, null, null]);
});

test("오픈 시각은 한국 시간으로, 행사 기간은 1월 5일 자정까지다", () => {
  const { opensAt } = parseIlseongOffer({ ...response, state: "scheduled", opens_at: "2026-12-28T01:00:00+00:00", options: [] });
  assert.equal(formatOpensAt(opensAt), "12월 28일 오전 10시");
  assert.equal(formatOpensAt(Date.parse("2026-12-28T15:30:00+09:00")), "12월 28일 오후 3시 30분");
  assert.equal(isSalePeriod(Date.parse("2027-01-05T23:59:59+09:00")), true);
  assert.equal(isSalePeriod(Date.parse("2027-01-06T00:00:00+09:00")), false);
});

test("결제가 끝나지 않으면 방금 주문서로 돌아가고, 다른 주문을 하면 잊는다", () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
  rememberIlseongOrder("/order?ilseong=2&workbook=1", storage);
  assert.equal(recallIlseongOrder(storage), "/order?ilseong=2&workbook=1");
  rememberIlseongOrder("/order", storage);
  assert.equal(recallIlseongOrder(storage), null);
  values.set("subook:ilseong-order-path", "https://example.com");
  assert.equal(recallIlseongOrder(storage), null);
  assert.equal(recallIlseongOrder(null), null);
});
