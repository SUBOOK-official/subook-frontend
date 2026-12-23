// 나이스페이 결제창에 넣는 면세 금액(taxFreeAmt) 조립 — 순수 함수(테스트 대상).
//
// 공식 문서: https://github.com/nicepayments/nicepay-manual (api/payment-window-server.md)
// - taxFreeAmt: 전체 거래금액(amount) 중 면세에 해당하는 금액. 안 보내면 전액 과세로 처리된다.
// - 승인 API 응답에는 카드 결제의 면세 금액이 돌아오지 않는다. 그래서 같은 값을 상점 예비필드
//   (mallReserved)에 실어 보내고, 서버(nicepay-return → confirm_pg_payment)가 되돌아온 값을
//   주문에 남긴다(orders.pg_tax_free_amount). 부분 환불 때 이 값으로 면세 취소 금액을 정한다.
// - mallReserved에는 큰따옴표를 쓸 수 없어 JSON 대신 `subookTaxFree:<금액>` 형식을 쓴다.
//   (서버 정규식 ^subookTaxFree:[0-9]{1,9}$ 와 한 쌍 — 형식을 바꾸면 양쪽을 같이 바꾼다)

const TAX_FREE_MARKER = "subookTaxFree";

// 결제 금액과 면세 금액이 정수이고 0 ≤ 면세 ≤ 결제일 때만 값을 돌려준다.
// 그 밖에는 빈 객체 — 결제창은 면세 금액 없이(전액 과세) 그대로 열린다.
export function buildNicepayTaxFreeParams(amount, taxFreeAmount) {
  if (!Number.isInteger(amount) || !Number.isInteger(taxFreeAmount)) return {};
  if (amount <= 0 || taxFreeAmount < 0 || taxFreeAmount > amount) return {};
  return {
    ...(taxFreeAmount > 0 ? { taxFreeAmt: taxFreeAmount } : {}),
    mallReserved: `${TAX_FREE_MARKER}:${taxFreeAmount}`,
  };
}
