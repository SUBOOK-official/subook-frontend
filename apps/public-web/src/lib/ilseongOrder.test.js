import test from "node:test";
import assert from "node:assert/strict";
import { ilseongOrderPath, ilseongPreviewItems, parseIlseongOrder } from "./ilseongOrder.js";

test("회원가입과 소셜 로그인 후에도 수량과 도착편 선택이 유지된다", () => {
  for (const quantity of [1, 2, 99]) {
    for (const workbook of [false, true]) {
      const path = ilseongOrderPath(quantity, workbook);
      const callback = new URLSearchParams(`next=${encodeURIComponent(path)}`);
      const selection = parseIlseongOrder(callback.get("next"));
      assert.deepEqual(selection, { quantity, workbook });
      const items = ilseongPreviewItems(selection);
      assert.equal(items.length, workbook ? 2 : 1);
      assert.equal(items[0].originalPrice, 784000);
      assert.equal(items.reduce((sum, item) => sum + item.price * item.quantity, 0),
        quantity * (workbook ? 274000 : 259000));
      assert.ok(items.every((item) => !item.bookId && !item.productId));
    }
  }
});

test("일반 주문, 잘못된 수량, 가격이나 외부 주소가 섞인 경로는 미리보기로 복원하지 않는다", () => {
  for (const path of [
    null, undefined, { pathname: "/order" }, "/order", "/cart",
    "/order?ilseong=0&workbook=0", "/order?ilseong=100&workbook=1",
    "/order?ilseong=1&workbook=2", "/order?ilseong=1&workbook=1&price=1",
    "//example.com/order?ilseong=1&workbook=1",
  ]) {
    assert.equal(parseIlseongOrder(path), null);
  }
});
