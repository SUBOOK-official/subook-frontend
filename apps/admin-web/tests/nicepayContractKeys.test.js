import { test } from "node:test";
import assert from "node:assert/strict";
import paymentCancelHandler from "../api/admin/payment-cancel.js";

// 사업자등록번호 변경(2026-12)으로 나이스페이 계약이 둘이 된 기간의 환불 —
// 결제를 승인한 계약의 키로만 취소가 나가야 하고, 확인이 안 되면 취소를 보내지 않아야 한다.
test("나이스페이 계약이 둘일 때 환불은 결제를 승인한 계약의 키로만 나간다", async (t) => {
  const savedFetch = globalThis.fetch;
  const savedError = console.error;
  const envKeys = [
    "SUPABASE_ADMIN_URL", "SUPABASE_ADMIN_ANON_KEY", "NICEPAY_API_BASE",
    "NICEPAY_CLIENT_KEY", "NICEPAY_SECRET_KEY", "NICEPAY_LEGACY_CLIENT_KEY", "NICEPAY_LEGACY_SECRET_KEY",
  ];
  const savedEnv = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));
  console.error = () => {};
  t.after(() => {
    globalThis.fetch = savedFetch;
    console.error = savedError;
    for (const [key, value] of Object.entries(savedEnv)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  });

  const NEW_KEYS = { client: "new-client", secret: "new-secret" };
  const OLD_KEYS = { client: "old-client", secret: "old-secret" };

  const scenarios = [
    {
      name: "이전 계약 결제 → 이전 계약 키로 전액 취소",
      tid: "tid-old-full", legacy: OLD_KEYS, owner: "old-client", amount: 11000,
      status: 200, cancelWith: "old-client",
    },
    {
      name: "새 계약 결제 → 현재 키로 전액 취소 (이전 계약 키는 쓰지 않음)",
      tid: "tid-new-full", legacy: OLD_KEYS, owner: "new-client", amount: 11000,
      status: 200, cancelWith: "new-client", neverUse: "old-client",
    },
    {
      name: "이전 계약 결제 부분환불 → 이전 계약 키로 금액 지정 취소",
      tid: "tid-old-partial", legacy: OLD_KEYS, owner: "old-client", amount: 4000,
      status: 200, cancelWith: "old-client",
    },
    {
      name: "어느 계약인지 조회로 확인되지 않으면 취소를 보내지 않는다",
      tid: "tid-unknown", legacy: OLD_KEYS, owner: null, amount: 11000,
      status: 502, code: "NICEPAY_CONTRACT_UNRESOLVED", cancelWith: null,
    },
    {
      name: "이전 계약 키가 없으면 조회 없이 기존과 같게 취소한다",
      tid: "tid-single", legacy: null, owner: "new-client", amount: 4000,
      status: 200, cancelWith: "new-client", pgCalls: 1,
    },
    {
      name: "이전 계약 키가 현재 키와 같으면 한 세트로 취급한다",
      tid: "tid-same", legacy: NEW_KEYS, owner: "new-client", amount: 4000,
      status: 200, cancelWith: "new-client", pgCalls: 1,
    },
  ];

  for (const scenario of scenarios) {
    await t.test(scenario.name, async () => {
      Object.assign(process.env, {
        SUPABASE_ADMIN_URL: "https://contract-test.invalid", SUPABASE_ADMIN_ANON_KEY: "mock-anon",
        NICEPAY_API_BASE: "https://pg.invalid",
        NICEPAY_CLIENT_KEY: NEW_KEYS.client, NICEPAY_SECRET_KEY: NEW_KEYS.secret,
      });
      if (scenario.legacy) {
        process.env.NICEPAY_LEGACY_CLIENT_KEY = scenario.legacy.client;
        process.env.NICEPAY_LEGACY_SECRET_KEY = scenario.legacy.secret;
      } else {
        delete process.env.NICEPAY_LEGACY_CLIENT_KEY;
        delete process.env.NICEPAY_LEGACY_SECRET_KEY;
      }

      const order = {
        id: 1, order_number: "TEST-0900", status: "preparing", payment_method: "card",
        payment_key: scenario.tid, pg_provider: "nicepay", total_amount: 11000, refunded_amount: 0,
      };
      const pgCalls = [];
      let balance = 11000;
      let committed = false;

      globalThis.fetch = async (input, options = {}) => {
        const url = new URL(typeof input === "string" ? input : input.url);
        const path = url.pathname;
        const body = options.body ? JSON.parse(options.body) : null;
        if (url.hostname === "contract-test.invalid") {
          if (path === "/auth/v1/user") return Response.json({ id: "00000000-0000-4000-8000-000000000099" });
          if (path.endsWith("/is_admin_user")) return Response.json(true);
          if (path.endsWith("/admin_assert_legacy_refund_allowed")) return Response.json(null);
          if (path.endsWith("/admin_get_refund_tax_free")) return Response.json({ pg_tax_free_amount: null, refund_tax_free_amount: null });
          if (path === "/rest/v1/orders") return Response.json(order);
          if (path.endsWith("/admin_refund_order_items")) {
            if (body.p_validate_only) {
              return Response.json({
                refund_amount: scenario.amount, remaining_refundable: 11000,
                order_fully_refunded: scenario.amount === 11000,
              });
            }
            committed = true;
            return Response.json({ refund_amount: scenario.amount });
          }
          throw new Error(`예상 밖 DB 요청: ${path}`);
        }
        if (url.hostname === "pg.invalid") {
          const basic = String(options.headers?.Authorization || "").replace(/^Basic\s+/, "");
          const [clientKey, secretKey] = Buffer.from(basic, "base64").toString("utf8").split(":");
          const expectedSecret = clientKey === NEW_KEYS.client ? NEW_KEYS.secret : OLD_KEYS.secret;
          assert.equal(secretKey, expectedSecret, "클라이언트 키와 시크릿 키는 같은 계약의 짝이어야 한다");
          const isCancel = path.endsWith("/cancel");
          pgCalls.push({ clientKey, isCancel, body });
          // 다른 계약의 키로는 조회도 취소도 되지 않는다
          if (clientKey !== scenario.owner) {
            assert.equal(isCancel, false, "다른 계약의 키로 취소를 보내면 안 된다");
            return Response.json({ resultCode: "A122", resultMsg: "타 상점 거래 처리 불가(MID 불일치)" });
          }
          if (isCancel) {
            const cancelAmt = body.cancelAmt ?? balance;
            balance -= cancelAmt;
            return Response.json({ resultCode: "0000", tid: scenario.tid });
          }
          return Response.json({
            resultCode: "0000", tid: scenario.tid, status: balance === 11000 ? "paid" : "partialCancelled",
            amount: 11000, balanceAmt: balance, cancels: [],
          });
        }
        throw new Error(`외부 호출 차단: ${url.hostname}${path}`);
      };

      const res = { status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
      await paymentCancelHandler({
        method: "POST", headers: { authorization: "Bearer mock-admin" },
        body: { orderId: 1, itemIds: [10], reason: "테스트 환불" },
      }, res);

      assert.equal(res.statusCode, scenario.status, JSON.stringify(res.body));
      const cancels = pgCalls.filter((call) => call.isCancel);
      if (scenario.cancelWith) {
        assert.equal(cancels.length, 1);
        assert.equal(cancels[0].clientKey, scenario.cancelWith);
        // 전액취소는 금액 생략, 부분취소는 금액 지정 — 기존 규칙 그대로
        assert.equal(cancels[0].body.cancelAmt, scenario.amount === 11000 ? undefined : scenario.amount);
        assert.equal(balance, 11000 - scenario.amount);
        assert.equal(committed, true);
      } else {
        assert.equal(cancels.length, 0);
        assert.equal(res.body.code, scenario.code);
        assert.equal(balance, 11000, "돈은 그대로여야 한다");
        assert.equal(committed, false, "PG 취소 없이 DB 환불을 확정하면 안 된다");
      }
      if (scenario.neverUse) assert.ok(!pgCalls.some((call) => call.clientKey === scenario.neverUse));
      if (scenario.pgCalls !== undefined) assert.equal(pgCalls.length, scenario.pgCalls);
    });
  }
});
