// 결제가 "실패"한 것인지 "고객이 그만둔" 것인지 가른다 — GA4 기록을 나누는 데만 쓴다(화면·주문 처리와 무관).
//
// 카드사·간편결제가 돌려주는 코드는 제각각이고 같은 코드가 다른 뜻으로도 쓰여서(예: A003) 문구를 함께 본다.
//   나이스페이 P091 "결제 요청을 취소하였습니다." · I002 "사용자가 결제를 취소하였습니다"
//     https://github.com/nicepayments/nicepay-manual/blob/main/common/code.md
//   카드사 인증창 "[A010]인증취소하셨습니다." · "[A003]인증 취소하셨습니다." (운영 기록에서 확인)
//   토스 PAY_PROCESS_CANCELED "결제가 사용자에 의해 취소되었습니다."
//     https://docs.tosspayments.com/reference/error-codes
// 누가 취소했는지 분명하지 않은 문구("취소되었거나 실패", 우리 서버의 "자동 취소했습니다")는 실패로 남긴다.
// 놓치는 것보다 한 번 더 확인하는 편이 낫다.
const CANCEL_CODES = new Set(["P091", "I002", "PAY_PROCESS_CANCELED"]);
const CANCEL_MESSAGES = [
  /취소\s*하(?:였|셨)습니다/,
  /사용자에 의해 취소되었습니다/,
  /^취소되었습니다\.?$/, // 토스 결제위젯을 닫았을 때
];

export function isPaymentCancelledByBuyer({ code, message } = {}) {
  if (CANCEL_CODES.has(String(code ?? "").trim())) return true;
  const text = String(message ?? "").trim();
  return CANCEL_MESSAGES.some((pattern) => pattern.test(text));
}
