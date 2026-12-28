import test from "node:test";
import assert from "node:assert/strict";
import { buildDepositShareText, sendDepositInfo } from "./depositShare.js";
import { KAKAO_TEXT_LIMIT, sendKakaoText } from "./kakaoShare.js";
import { BANK_ACCOUNT, BANK_NAME } from "./paymentBankInfo.js";

const order = { itemTitles: ["수능 스타트 SET", "다른 교재"], totalAmount: 262500, recipientName: "홍길동", orderNumber: "ORD-2412-0042", createdAt: "2026-12-29T06:20:00Z" };

test("부모님께 보낼 문장에 입금에 필요한 정보가 모두 들어간다", () => {
  const text = buildDepositShareText(order);
  assert.match(text, /주문: 수능 스타트 SET 외 1건/);
  assert.match(text, /금액: 262,500원/);
  assert.ok(text.includes(`${BANK_NAME} ${BANK_ACCOUNT}`));
  assert.match(text, /입금자명: 홍길동0042/);
  // 한국 시각 12월 29일 15:20 주문 → 24시간 뒤
  assert.match(text, /기한: 12월 30일.*3:20까지/);
});

test("상품명·주문 시각을 아직 못 읽었어도 빈 줄이나 잘못된 날짜를 남기지 않는다", () => {
  const text = buildDepositShareText({ ...order, itemTitles: [], createdAt: null });
  assert.doesNotMatch(text, /주문:|undefined|null|Invalid/);
  assert.match(text, /기한: 주문 후 24시간 이내/);
});

test("카카오톡 글자 수 한도를 넘으면 상품명만 줄이고 입금 정보는 그대로 둔다", () => {
  const long = { ...order, recipientName: "남궁길동", itemTitles: ["2027 수능 대비 아주 긴 교재 이름 ".repeat(12), "다른 교재"] };
  const text = buildDepositShareText(long, { maxLength: KAKAO_TEXT_LIMIT, withUrl: false });
  assert.ok(text.length <= KAKAO_TEXT_LIMIT, String(text.length));
  assert.match(text, /주문: 2027 수능 .*… 외 1건/);
  assert.ok(text.includes(BANK_ACCOUNT));
  assert.match(text, /금액: 262,500원/);
  assert.match(text, /입금자명: 남궁길동0042/);
  assert.match(text, /3:20까지/);
  assert.doesNotMatch(text, /https:/);
  // 짧은 주문은 줄이지 않는다.
  assert.match(buildDepositShareText(order, { maxLength: KAKAO_TEXT_LIMIT, withUrl: false }), /주문: 수능 스타트 SET 외 1건/);
});

test("카카오톡 보내기가 실패하면 다른 방법으로 넘어갈 수 있게 알려 준다", (t) => {
  t.after(() => { delete globalThis.window; });
  const sent = [];
  globalThis.window = { Kakao: { Share: { sendDefault: (message) => sent.push(message) } } };
  assert.equal(sendKakaoText("본문"), true);
  assert.equal(sent[0].objectType, "text");
  assert.equal(sent[0].text, "본문");
  assert.equal(sent[0].link.webUrl, "https://subook.kr");
  globalThis.window = {};
  assert.equal(sendKakaoText("본문"), false);
});

test("공유 창이 없거나 PC면 복사하고, 사용자가 닫으면 아무것도 하지 않는다", async (t) => {
  const saved = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  t.after(() => { Object.defineProperty(globalThis, "navigator", saved); delete globalThis.window; });
  const run = (nav, coarse) => {
    Object.defineProperty(globalThis, "navigator", { value: nav, configurable: true });
    globalThis.window = { matchMedia: () => ({ matches: coarse }) };
    return sendDepositInfo("본문");
  };
  const copied = [];
  const clipboard = { writeText: async (value) => { copied.push(value); } };
  const shared = [];
  assert.equal(await run({ clipboard, share: async (data) => { shared.push(data); } }, true), "shared");
  assert.deepEqual([shared, copied], [[{ text: "본문" }], []]);
  assert.equal(await run({ clipboard, share: async () => { throw Object.assign(new Error(), { name: "AbortError" }); } }, true), "cancelled");
  assert.equal(copied.length, 0);
  assert.equal(await run({ clipboard, share: async () => { throw new Error("blocked"); } }, true), "copied");
  assert.equal(await run({ clipboard, share: async () => { throw new Error("must not open"); } }, false), "copied");
  assert.equal(await run({ clipboard }, true), "copied");
  assert.equal(await run({ clipboard: { writeText: async () => { throw new Error("denied"); } } }, true), "failed");
});
