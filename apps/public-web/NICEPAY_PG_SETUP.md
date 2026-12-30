# 나이스페이먼츠 포스타트(카드 결제창) 연동 — 운영 셋업 가이드

2026-07-27 도입. 토스페이먼츠 정식 계약이 늦어져 나이스페이 포스타트를 선도입.
결제창(Server 승인 모델) 방식이며, 임시오픈 기간엔 **카드 결제만** 가능하다
(가상계좌/계좌이체/간편결제는 정식 오픈 후 — 정식 오픈 전 결제분은 정산 보류됨에 유의).

공식 문서: <https://github.com/nicepayments/nicepay-manual> (`api/payment-window-server.md`)

## 구성 요소

| 파일 | 역할 |
|------|------|
| `src/lib/nicepay.js` | JS SDK 로더 + `AUTHNICE.requestPay` 래퍼 (`NICEPAY_READY` 플래그) |
| `src/pages/PublicOrderPage.jsx` | `PG_PROVIDER`(nicepay > toss 우선) 분기, 카드 선택 UI, 제출 시 결제창 호출 |
| `api/payments/nicepay-return.js` | returnUrl POST 수신 → signature 검증 → `finalize_pg_checkout_session` RPC(주문 생성) → 승인 API → `confirm_pg_payment` RPC → `/order/complete/:id` 303 |

결제 흐름(2026-08-03 '선주문 생성' 폐지): `create_pg_checkout_session`(결제 세션 —
주문·재고 선점 없음) → 결제창 인증 → returnUrl POST → `finalize_pg_checkout_session`으로
**그때 주문 생성**(재고·쿠폰·금액 재검증, 실패 시 승인 미진행=청구 없음) → 서버 승인 →
pending→preparing + books=reserved (RPC는 토스와 공용, `p_provider='nicepay'`,
`payment_key` 컬럼에 나이스페이 **TID** 저장 — 취소 API `/v1/payments/{tid}/cancel`에 필요).

결제창을 그냥 닫고 이탈하면 세션만 남는다(24h 뒤 자동 청소) — 과거처럼 '입금대기'
주문이 마이페이지에 남거나 책이 30분간 품절로 잠기거나 장바구니가 비워지지 않는다.

승인 후 RPC 확정이 실패하면(재고 충돌 등) **전액 자동취소**를 시도한다(토스 confirm.js와
다른 점 — 고객 돈이 묶이지 않게 하는 방어). 취소도 실패하면 Vercel 로그에 CRITICAL이
남으니 수동 환불 처리할 것.

## 환경 변수 (Vercel public-web 프로젝트)

| 변수 | 범위 | 값 | 비고 |
|------|------|----|------|
| `VITE_NICEPAY_ENABLED` | 빌드(VITE) | `true` | `VITE_NICEPAY_CLIENT_KEY`와 둘 다 있어야 카드 UI 노출 |
| `VITE_NICEPAY_CLIENT_KEY` | 빌드(VITE) | 클라이언트 키 | 상점관리자 → 개발정보 → +발급 |
| `NICEPAY_CLIENT_KEY` | 서버 | 클라이언트 키 | returnUrl 서버리스의 signature 검증·Basic 인증용 |
| `NICEPAY_SECRET_KEY` | 서버 | 시크릿 키 | **서버 전용 — VITE_ 접두사 금지** |
| `NICEPAY_API_BASE` | 서버(선택) | 미설정 권장 | 미설정 시 클라이언트 키 `S2_` 접두사면 샌드박스, 아니면 운영 API 자동 선택 |
| `VITE_NICEPAY_TAX_FREE_ENABLED` | 빌드(VITE) | `true` | 결제창에 면세 금액(`taxFreeAmt`)을 보낸다. 새 계약(일반과세) 키로 바꿀 때 함께 켠다. 없으면 보내지 않음 |

기존 `SUPABASE_*`/`CRON_SECRET`(알림톡)은 토스 연동 때 이미 설정돼 있음.

## 로컬 E2E (샌드박스)

1. `frontend/.env.development.local`에 샌드박스 키(공식 문서 공개 값) — 이미 작성됨.
2. 서버리스 셔틀 실행: `node frontend/scripts/dev-api-server.mjs` (3999)
3. `npm --prefix frontend run dev:public` — vite가 `/api`를 3999로 프록시.
4. 주문 → 카드 선택 → 결제하기 → 샌드박스 결제창(실결제불가) → 승인 → 주문완료 확인.
5. ⚠ 로컬 E2E도 **실제 프로덕션 DB**를 쓴다: 주문·재고 전이가 진짜로 일어나고
   슬랙 주문 알림·구글시트 기록이 발동한다. 테스트 후 주문 취소로 원복할 것.
   (CRON_SECRET이 로컬에 없어 알림톡은 자동으로 스킵된다.)

## 운영 전환 절차

1. 상점관리자(<https://start.nicepay.co.kr/merchant/login/main.do>) → 개발정보 → 클라이언트/시크릿 키 발급.
   로그인 주소는 `start.nicepay.co.kr`이다(`npg.nicepay.co.kr` 아님, 2026-12-19 확인).
   영업일 업무시간이 아니면 "운영시간 안내" 화면이 뜨고 로그인이 막힌다.
2. Vercel env 4종을 Production 범위로 설정 (`VITE_NICEPAY_ENABLED=true` + 키 3종).
3. `npm run deploy:public` 재배포(VITE_ 값은 빌드타임이라 재배포 필수).
4. 소액 실결제 → 즉시 어드민에서 결제취소로 검증 (임시오픈 기간이라 승인 즉시 가능).
5. 카드사 심사용 결제경로 PPTX 제출(`forstartups@nicevan.co.kr`)은 별도 트랙.

## 간편결제 (2026-12-28)

주문서에서 카카오페이·네이버페이를 고르면 그 결제창이 바로 열린다. 코드는 `src/lib/easyPay.js`.

| 주문서 | `method` | 승인 응답 `payMethod` | `orders.payment_method` |
|--------|----------|----------------------|-------------------------|
| 신용/체크카드 | `card` | `card` | `card` |
| 카카오페이 | `kakaopay` (카드 전액 또는 머니 전액) | `kakaopay` | `kakao_pay` |
| 네이버페이 | `naverpayCard` (카드만, 포인트 이용 불가) | `naverpay` | `naver_pay` |

- 결제 세션은 회원·비회원 모두 `card`로 만들고, 결제 확정 때 `confirm_pg_payment`가 승인 응답의 `payMethod`로
  실제 수단을 기록한다(마이그레이션 `20261228031500`). 미결제 주문을 숨기거나 만료시키는 규칙은 카드와 같다.
- 새 계약(719-22-02410)의 결제창 설정에 켜진 간편결제는 카카오페이(`E016`)와 네이버페이(`E020`) 둘뿐이다
  (2026-12-28 결제창 설정값으로 확인). PAYCO·삼성페이·SSGPAY는 열자마자 `P091`로 닫힌다.
- 나이스페이는 2026-07-27 메일에서 "간편결제는 정식 오픈 이후 사용 가능"이라고 안내했다. 새 계약은 임시 오픈이라
  결제창이 열려도 승인이 되는지는 실결제로 확인해야 한다.
- 상점관리자 확인(2026-12-28, 접수일 2026.12.21 계약): 이용서비스관리에서 카카오페이·네이버페이 사용이 켜져 있고
  삼성페이는 꺼져 있다. 간편결제 수수료 3.2%, 정산 일일(+5일)로 신용카드와 같다. 계약 진행 현황은 "결제수단 심사 중"이며
  심사상태조회에 "카드사 심사현황은 간편결제 심사도 함께 포함"이라고 나온다 — 카드사 심사가 끝나면 간편결제 심사도 끝난다.
- **2026-12-30 전체 공개**(임시 오픈 중, 정산은 나중에 받아도 된다는 결정). 개인정보처리방침 위탁업무와 환불정책 문구도 함께 고쳤다.
- 공개 스위치: `easyPay.js`의 `EASY_PAY_OPEN`. 승인이 계속 거절되면 `false`로 바꿔 배포한다. 그동안에는
  `https://subook.kr/?easypay=1`로 들어온 브라우저 탭에만 버튼이 보인다(`?easypay=0`으로 해제).
- 아직 확인 안 된 것: 카카오페이·네이버페이 각각 실결제 → 어드민에 결제수단 표시 → 부분환불 → 남은 금액 환불.

## 롤백

`VITE_NICEPAY_ENABLED` 제거(또는 `false`) 후 재배포 → 계좌이체 전용 UI로 복귀.
서버리스는 남아 있어도 결제창이 안 열리므로 안전.

## 사업자등록번호 변경에 따른 계약 전환 (2026-12)

포스타트는 사업자등록번호 기준 계약이라 번호가 바뀌면 정보 변경이 안 되고 새 계약을 맺는다.
그래서 상점관리자에 같은 이름("수북(SUBOOK)")의 상점이 2개 보인다.

### 상점 2개 구분법

이름과 화면이 같으므로 **상점설정 → 계약 진행 현황의 계약서 접수일**로 구분한다.
목록 순서는 믿지 말고 매번 접수일을 확인할 것.

| 계약 | 계약서 접수일 | 사업자등록번호 | 비고 |
|------|---------------|----------------|------|
| 이전 계약 | 2026.07.26 | 421-99-01928 (폐업) | 2026-12-23 13:25까지 운영 사이트가 쓴 쪽. 그 전 결제의 환불에만 쓰인다 |
| 새 계약 | 2026.12.21 | 719-22-02410 | 2026-12-23 13:25부터 운영 사이트가 쓰는 쪽. 임시 오픈, 카드사 심사 중 |

사업자등록번호는 계약 시기로 짝지은 것이다. 개발자 계정으로는 기본정보관리 화면이 열리지 않아
상점관리자 화면에서 번호를 직접 확인하지는 못했다(2026-12-22).

KEY 조회·발급은 개발정보 화면의 "인증"(비밀번호 + 정산은행·계좌 + 요청자 이름·연락처)을 거쳐야 한다.

### 환불은 결제를 승인한 계약의 키로만 된다

어드민 환불(`admin-web/api/admin/payment-cancel.js`)은 키 세트를 둘까지 읽는다 (Vercel **admin-web** 프로젝트).

| 변수 | 값 |
|------|----|
| `NICEPAY_CLIENT_KEY` / `NICEPAY_SECRET_KEY` | 현재 계약의 키 |
| `NICEPAY_LEGACY_CLIENT_KEY` / `NICEPAY_LEGACY_SECRET_KEY` | 이전 계약의 키 (선택) |

- 이전 계약 키가 없거나 현재 키와 같으면 지금까지와 똑같이 동작한다.
- 둘 다 있으면 거래조회(읽기 전용)로 그 결제가 어느 계약 것인지 확인한 뒤, 그 계약의 키로 취소한다.
- 어느 쪽으로도 조회되지 않으면 취소를 보내지 않고 `NICEPAY_CONTRACT_UNRESOLVED`로 멈춘다(돈은 그대로).
- 거래번호(TID) 형식으로 계약을 추측하지 않는다. 공식 문서에 TID 구성 규칙이 없다.

### 전환 순서

1. 새 계약의 개발정보에서 키 발급(이전과 같은 Server 승인 방식).
2. **admin-web** env: `NICEPAY_LEGACY_*` 2종에 이전 계약 키를 넣고, `NICEPAY_CLIENT_KEY`/`NICEPAY_SECRET_KEY`를
   새 계약 키로 바꾼 뒤 `npm run deploy:admin`. 이 시점에는 결제가 전부 이전 계약이지만 환불은 정상 동작한다.
3. **public-web** env: `VITE_NICEPAY_CLIENT_KEY`·`NICEPAY_CLIENT_KEY`·`NICEPAY_SECRET_KEY`를 새 계약 키로 바꾸고
   `VITE_NICEPAY_TAX_FREE_ENABLED=true`를 추가한 뒤 `npm run deploy:public`.
   이때부터 새 결제가 새 계약으로, 면세 금액과 함께 들어간다.
4. 검증: 소액 실결제 → 어드민 부분환불 → 남은 금액 환불 → 상점관리자의 **새 계약** 화면에서 승인·취소와
   정산정보 → 부가세참고자료의 면세 금액 확인. 최초 전액취소(금액 생략)도 따로 한 번 확인한다.
5. 이전 계약으로 결제된 주문의 환불이 더 없을 때까지 `NICEPAY_LEGACY_*`를 유지한다.
   이전 계약 해지와 그 정산 계좌 해지도 그때까지 미룬다.

admin을 먼저 바꾸는 이유: public을 먼저 바꾸면 새 계약 결제가 생겼는데 어드민은 이전 키만 가진 구간이 생겨
그 결제의 환불이 막힌다.

### 전환 전 확인할 것

- 임시 오픈 기간의 정산 보류 여부(2026-07 계약 때는 정식 오픈까지 보류됐다).
- 새 계약의 이용서비스관리 → 공통 → "영수증(매출전표) 부가세 표기"는 **지정금액**이다(2026-12-23 화면 확인).

### 전환 기록 (2026-12-23)

- 새 계약 키 발급(Server 승인·Basic 인증) → admin 배포 13:22 → public 배포 13:25(`VITE_NICEPAY_TAX_FREE_ENABLED=true`).
  이 시각 이후 결제는 새 계약으로 들어간다.
- 실결제 검증(ORD-2612-0561, 카드 6,600원 = 교재 1,800원 × 2 + 배송비 3,000원, 전액 면세, 13:54 승인)
  - 승인 응답에 `mallReserved`(`subookTaxFree:6600`)가 되돌아와 `pg_tax_free_amount` 6,600원이 기록됐다.
  - 부분환불 1,800원(14:02) → 남은 4,800원 환불(14:04). 둘 다 금액 지정 취소라 `taxFreeAmt`가 함께 나간다.
    상점관리자 **새 계약** 결제내역에 승인 1건·부분취소 2건, 취소 후 잔액 0원으로 잡혔다.
  - 주문은 환불 완료, 두 권 모두 판매중으로 복귀, `refunded_tax_free_amount` 6,600원.
- 전환 이후 실제 결제(2026-12-26 DB 조회) — 12/23 13:25 ~ 12/25 카드 승인 7건 114,000원(검증용 6,600원 포함).
  전부 `pg_tax_free_amount`가 `tax_free_amount`와 같고(전액 면세), 비어 있거나 어긋난 건은 없다.
  날짜별로 12/23 24,100원(이 중 6,600원 취소) · 12/24 28,900원 · 12/25 61,000원.
- 아직 확인하지 못한 것
  - 최초 전액취소(금액 생략) — 검증용 결제를 따로 하지 않기로 했다(12/26). 실제 전액 환불이 처음 나갈 때 확인한다.
  - 부가세참고자료의 면세 금액 — 상점관리자는 영업일 업무 시간에만 열린다(12/26 토요일에는 운영시간 안내만 나옴).
    영업일에 조회해 위 금액(승인 114,000원, 취소 6,600원, 과세 0원)과 맞는지 본다.
  - 과세가 섞인 결제 — 과세·면세 원가가 들어간 세트 상품이 생긴 뒤에 확인한다.
  - `NICEPAY_LEGACY_*` 값 — 미리 시험할 방법이 없다. 이전 계약 결제의 첫 환불 때 확인된다(틀리면 취소를 보내지 않고 멈춘다).
- 개발자 계정으로는 결제내역의 거래 상세가 열리지 않는다("서비스 이용권한이 없습니다"). 건별 면세 금액은 상세로 볼 수 없다.

## 과세·면세 구분 (2026-12-23)

새 사업자는 일반과세자다. 중고 교재는 면세, 자체 학습지 세트는 면세(교재)와 과세(굿즈)가 한 가격에 섞여 있다.
그래서 결제마다 면세 금액을 계산해 결제창에 보내고, 환불 때도 취소액 중 면세 금액을 보낸다.

| 단계 | 하는 일 | 위치 |
|------|---------|------|
| 견적·주문 | 품목별 과세분 계산(쿠폰·포인트 배분 뒤, 원 단위 버림), 배송비는 상품의 과세·면세 비율로 나눔. 주문·품목에 저장 | DB `compute_order_tax_split`, `create_order_core` |
| 결제창 | `taxFreeAmt` = 결제 세션 응답의 `tax_free_amount`. 같은 값을 `mallReserved`(`subookTaxFree:<금액>`)에 실음 | `src/lib/nicepay.js`, `src/lib/nicepayTaxFree.js` |
| 결제 확정 | 되돌아온 `mallReserved`를 `orders.pg_tax_free_amount`로 기록. 주문 계산값과 다르면 운영 슬랙 알림 | `api/payments/nicepay-return.js`, DB `confirm_pg_payment` |
| 환불 | 금액 지정 취소에 `taxFreeAmt`(이번 취소액 중 면세 금액) 전달, 누계는 `orders.refunded_tax_free_amount` | admin `api/admin/payment-cancel.js`, DB `admin_get_refund_tax_free` |

- 상품별 과세·면세 원가는 `product_tax_rules`에 둔다(`admin_set_product_tax_rule`). 규칙이 없는 상품은 전액 면세.
  넣는 곳: 어드민 「일성월심 앱 › 학습지 › 3단계 판매 상품」의 [과세·면세 원가 넣기]. 원가를 넣지 않은 상품은 4단계 [판매 시작]이 눌리지 않는다(굿즈가 없는 상품은 굿즈 원가 0).
- 승인 API 응답에는 카드 결제의 면세 금액이 돌아오지 않는다. 그래서 `mallReserved`로 "보낸 값"을 남긴다.
  `mallReserved`는 큰따옴표를 쓸 수 없어 JSON이 아니다. 형식을 바꾸면 클라이언트와 DB 정규식을 같이 바꾼다.
- `pg_tax_free_amount`가 비어 있는 주문(면세 금액을 보내지 않은 결제)의 환불은 이전과 같게 금액만 보낸다.
- 금액을 생략하는 최초 전액취소에는 `taxFreeAmt`를 붙이지 않는다. 공식 문서에 전액취소의 면세 금액 처리가
  적혀 있지 않아 새 계약 전환 때 실결제로 확인한다.
- 규격: <https://github.com/nicepayments/nicepay-manual/blob/main/api/payment-window-server.md>,
  <https://github.com/nicepayments/nicepay-manual/blob/main/api/cancel.md>
