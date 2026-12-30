import { test } from "node:test";
import assert from "node:assert/strict";
import { isPaymentCancelledByBuyer } from "./paymentCancel.js";

test("고객이 결제창을 닫거나 인증을 그만둔 것은 취소로 본다", () => {
  for (const input of [
    { message: "결제 요청을 취소하였습니다.[P091]" },
    { code: "P091" },
    { code: "I002", message: "사용자가 결제를 취소하였습니다." },
    { message: "[A010]인증취소하셨습니다.[SCREENID:300]" },
    { message: "[A003]인증 취소하셨습니다." },
    { code: "PAY_PROCESS_CANCELED", message: "결제가 사용자에 의해 취소되었습니다." },
    { message: "취소되었습니다." },
  ]) {
    assert.equal(isPaymentCancelledByBuyer(input), true, JSON.stringify(input));
  }
});

test("거절·장애와 누가 취소했는지 모르는 문구는 실패로 남긴다", () => {
  for (const input of [
    { message: "계좌잔액부족 잔액확인요망" },
    { message: "사용한도초과" },
    { code: "P045", message: "이미 처리된 거래건 입니다." },
    { code: "U311", message: "인증이 취소되었거나 실패하였습니다. 다시 시도하여 주십시요." },
    { code: "PAY_PROCESS_ABORTED", message: "결제가 취소되었거나 진행되지 않았습니다." },
    { code: "9999", message: "결제가 취소 되었습니다.[9999]" },
    { code: "A003", message: "필수입력값(이통사구분) 누락" },
    // 우리 서버가 주문 확정에 실패해 되돌린 결제 — 반드시 확인해야 하는 실패다
    { code: "ORDER_CONFIRM_FAILED", message: "주문 처리에 실패해 결제를 자동 취소했습니다. 다른 분이 먼저 구매했을 수 있으니 장바구니를 확인해 주세요." },
    { code: "AUTH_FAILED", message: "결제 인증이 완료되지 않았습니다." },
    {},
  ]) {
    assert.equal(isPaymentCancelledByBuyer(input), false, JSON.stringify(input));
  }
  assert.equal(isPaymentCancelledByBuyer(), false);
});
