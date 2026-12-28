import test from "node:test";
import assert from "node:assert/strict";
import {
  EASY_PAY_METHODS,
  EASY_PAY_VISIBLE,
  findEasyPayMethod,
  isPgPaymentMethod,
  toNicepayMethod,
} from "./easyPay.js";

test("간편결제는 계약에 켜진 두 가지만, 나이스페이 결제창 값으로 연다", () => {
  assert.deepEqual(EASY_PAY_METHODS.map((method) => method.id), ["kakao_pay", "naver_pay"]);
  assert.equal(toNicepayMethod("kakao_pay"), "kakaopay");
  assert.equal(toNicepayMethod("naver_pay"), "naverpayCard");
});

test("카드와 모르는 값은 카드 결제창으로 연다", () => {
  for (const id of ["card", "toss_pay", "", null, undefined]) {
    assert.equal(toNicepayMethod(id), "card");
    assert.equal(findEasyPayMethod(id), null);
  }
});

test("무통장입금만 결제창 수단이 아니다", () => {
  for (const id of ["card", "kakao_pay", "naver_pay", "toss_pay"]) assert.equal(isPgPaymentMethod(id), true);
  for (const id of ["bank_transfer", null, undefined, ""]) assert.equal(isPgPaymentMethod(id), false);
});

test("확인용 주소로 들어오지 않으면 간편결제가 보이지 않는다", () => {
  assert.equal(EASY_PAY_VISIBLE, false);
});
