import { test } from "node:test";
import assert from "node:assert/strict";
import paymentCancelHandler from "../api/admin/payment-cancel.js";

// 과세·면세가 섞인 결제(2026-12 일반과세 전환)의 환불 —
// 결제창에 면세 금액을 보낸 결제를 금액 지정으로 취소할 때만 이번 취소액 중 면세 금액을 함께 보낸다.
test("나이스페이 환불에 면세 금액을 붙이는 규칙", async (t) => {
  const savedFetch = globalThis.fetch;
  const savedError = console.error;
  const env = {
    SUPABASE_ADMIN_URL: "https://taxfree-test.invalid", SUPABASE_ADMIN_ANON_KEY: "mock-anon",
    NICEPAY_CLIENT_KEY: "mock-client", NICEPAY_SECRET_KEY: "mock-secret", NICEPAY_API_BASE: "https://pg.invalid",
    NICEPAY_LEGACY_CLIENT_KEY: undefined, NICEPAY_LEGACY_SECRET_KEY: undefined,
  };
  const savedEnv = Object.fromEntries(Object.keys(env).map((key) => [key, process.env[key]]));
  for (const [key, value] of Object.entries(env)) {
    if (value === undefined) delete process.env[key]; else process.env[key] = value;
  }
  console.error = () => {};
  t.after(() => {
    globalThis.fetch = savedFetch;
    console.error = savedError;
    for (const [key, value] of Object.entries(savedEnv)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  });

  // 세트 259,000원(면세 194,178) + 교재 12,000원 = 271,000원 결제
  const TOTAL = 271000;
  const scenarios = [
    {
      name: "면세 금액을 보낸 결제의 부분환불 → 취소액 중 면세 금액을 함께 보낸다",
      refunded: 0, amount: 100000, itemIds: [10],
      taxFree: { pg_tax_free_amount: 206178, refund_tax_free_amount: 74973 },
      expect: { cancelAmt: 100000, taxFreeAmt: 74973 },
    },
    {
      name: "교재만 환불 → 취소액 전부가 면세",
      refunded: 0, amount: 12000, itemIds: [11],
      taxFree: { pg_tax_free_amount: 206178, refund_tax_free_amount: 12000 },
      expect: { cancelAmt: 12000, taxFreeAmt: 12000 },
    },
    {
      name: "과세분만 남은 환불(면세 0원) → 면세 금액을 붙이지 않는다",
      refunded: 270000, amount: 1000, itemIds: [10],
      taxFree: { pg_tax_free_amount: 206178, refund_tax_free_amount: 0 },
      expect: { cancelAmt: 1000, taxFreeAmt: undefined },
    },
    {
      name: "부분환불 뒤 남은 전액 → 금액 지정 취소이므로 남은 면세 금액을 보낸다",
      refunded: 12000, amount: 259000, itemIds: [10],
      taxFree: { pg_tax_free_amount: 206178, refund_tax_free_amount: 194178 },
      expect: { cancelAmt: 259000, taxFreeAmt: 194178 },
    },
    {
      name: "면세 금액을 보내지 않은 결제(이전 결제) → 기존과 같게 금액만 보낸다",
      refunded: 0, amount: 12000, itemIds: [11],
      taxFree: { pg_tax_free_amount: null, refund_tax_free_amount: null },
      expect: { cancelAmt: 12000, taxFreeAmt: undefined },
    },
    {
      name: "최초 전액취소 → 금액도 면세 금액도 없이 보내고, 면세 금액을 묻지도 않는다",
      refunded: 0, amount: TOTAL, itemIds: [10, 11],
      taxFree: { pg_tax_free_amount: 206178, refund_tax_free_amount: 206178 },
      expect: { cancelAmt: undefined, taxFreeAmt: undefined, noLookup: true },
    },
    {
      name: "면세 금액 확인에 실패하면 결제를 취소하지 않는다",
      refunded: 0, amount: 12000, itemIds: [11],
      taxFreeError: true,
      expect: { blocked: "REFUND_TAX_FREE_LOOKUP_FAILED" },
    },
    {
      name: "면세 금액이 취소액보다 크게 오면 결제를 취소하지 않는다",
      refunded: 0, amount: 12000, itemIds: [11],
      taxFree: { pg_tax_free_amount: 206178, refund_tax_free_amount: 12001 },
      expect: { blocked: "REFUND_TAX_FREE_LOOKUP_FAILED" },
    },
  ];

  for (const scenario of scenarios) {
    await t.test(scenario.name, async () => {
      const order = {
        id: 77, order_number: "TEST-TAX-1", status: "preparing", payment_method: "card",
        payment_key: "tid-tax", pg_provider: "nicepay", total_amount: TOTAL, refunded_amount: scenario.refunded,
      };
      const cancels = [];
      const lookups = [];
      let committed = false;
      let balance = TOTAL - scenario.refunded;

      globalThis.fetch = async (input, options = {}) => {
        const url = new URL(typeof input === "string" ? input : input.url);
        const path = url.pathname;
        const body = options.body ? JSON.parse(options.body) : null;
        if (url.hostname === "taxfree-test.invalid") {
          if (path === "/auth/v1/user") return Response.json({ id: "00000000-0000-4000-8000-000000000099" });
          if (path.endsWith("/is_admin_user")) return Response.json(true);
          if (path.endsWith("/admin_assert_legacy_refund_allowed")) return Response.json(null);
          if (path === "/rest/v1/orders") return Response.json(order);
          if (path.endsWith("/admin_get_refund_tax_free")) {
            lookups.push(body);
            if (scenario.taxFreeError) return Response.json({ message: "mock db error" }, { status: 500 });
            return Response.json(scenario.taxFree);
          }
          if (path.endsWith("/admin_refund_order_items")) {
            if (body.p_validate_only) {
              return Response.json({
                refund_amount: scenario.amount, remaining_refundable: TOTAL - scenario.refunded,
                order_fully_refunded: scenario.amount === TOTAL - scenario.refunded,
              });
            }
            committed = true;
            return Response.json({ refund_amount: scenario.amount });
          }
          throw new Error(`예상 밖 DB 요청: ${path}`);
        }
        if (url.hostname === "pg.invalid") {
          if (path.endsWith("/cancel")) {
            cancels.push(body);
            balance -= body.cancelAmt ?? balance;
            return Response.json({ resultCode: "0000", tid: "tid-tax" });
          }
          return Response.json({
            resultCode: "0000", tid: "tid-tax", status: balance === TOTAL ? "paid" : "partialCancelled",
            amount: TOTAL, balanceAmt: balance, cancels: [],
          });
        }
        throw new Error(`외부 호출 차단: ${url.hostname}${path}`);
      };

      const res = { status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
      await paymentCancelHandler({
        method: "POST", headers: { authorization: "Bearer mock-admin" },
        body: { orderId: 77, itemIds: scenario.itemIds, refundAmount: scenario.amount, reason: "테스트 환불" },
      }, res);

      if (scenario.expect.blocked) {
        assert.equal(res.statusCode, 502, JSON.stringify(res.body));
        assert.equal(res.body.code, scenario.expect.blocked);
        assert.equal(cancels.length, 0, "면세 금액을 모르는 채로 취소를 보내면 안 된다");
        assert.equal(committed, false, "PG 취소 없이 DB 환불을 확정하면 안 된다");
        return;
      }
      assert.equal(res.statusCode, 200, JSON.stringify(res.body));
      assert.equal(cancels.length, 1);
      assert.equal(cancels[0].cancelAmt, scenario.expect.cancelAmt);
      assert.equal(cancels[0].taxFreeAmt, scenario.expect.taxFreeAmt);
      assert.equal(cancels[0].orderId, `TEST-TAX-1-R${scenario.refunded + scenario.amount}`);
      assert.equal(committed, true);
      if (scenario.expect.noLookup) {
        assert.equal(lookups.length, 0);
      } else {
        // 선택한 품목과 이번 환불액으로 묻는다
        assert.deepEqual(lookups, [{ p_order_id: 77, p_order_item_ids: scenario.itemIds, p_refund_amount: scenario.amount }]);
      }
    });
  }
});
