import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { formatMetaMemberMatchingStart, hashMetaMember, isMetaMemberMatchingActive } from "./metaPixel.js";

const STARTS_AT = "2027-01-06T00:00:00+09:00";
const ACTIVE = { startsAt: STARTS_AT, now: Date.parse("2027-01-07T00:00:00+09:00") };
const MEMBER = { email: "member@example.com", phone: "010-1234-5678" };
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const HASHED = { em: sha256("member@example.com"), ph: sha256("821012345678") };

// 픽셀 상태는 페이지마다 하나라 모듈 변수로 둔다. 테스트마다 새 모듈로 시작한다.
let pageCount = 0;
async function openPage({ waitForMember = false } = {}) {
  const { installMetaPixel, syncMetaMember } = await import(`./metaPixel.js?page=${++pageCount}`);
  const scripts = [];
  const document = { createElement: () => ({}), head: { appendChild: (script) => scripts.push(script) } };
  const window = { location: { origin: "https://subook.kr" }, navigator: {}, crypto: globalThis.crypto };
  installMetaPixel({ production: true, waitForMember, window, document });
  return {
    scripts,
    sync: (member, options = ACTIVE) => syncMetaMember(member, { window, ...options }),
    queue: () => window.fbq.queue.map((args) => Array.from(args)),
    // SDK가 실행되면 대기 목록을 비우고 callMethod로 직접 받는다.
    runSdk: () => {
      const calls = [];
      window.fbq.callMethod = (...args) => calls.push(args);
      return calls;
    },
  };
}

test("회원 매칭: 서버 구매 이벤트와 같은 규칙으로 정규화해 해시만 만든다", async () => {
  assert.deepEqual(await hashMetaMember({ email: "  Member@Example.com ", phone: "010-1234-5678" }), HASHED);
  assert.deepEqual(await hashMetaMember({ email: "", phone: "+82 10-1234-5678" }), { ph: HASHED.ph });
  assert.deepEqual(await hashMetaMember({ email: "member@example.com", phone: "02-123-4567" }), { em: HASHED.em });
  assert.equal(await hashMetaMember({ email: "주소아님", phone: "" }), null);
  assert.equal(await hashMetaMember(), null);
});

test("회원 매칭: 시작 시각이 없거나 되기 전이면 해시를 보내지 않는다", async () => {
  assert.equal(isMetaMemberMatchingActive(null), false);
  assert.equal(isMetaMemberMatchingActive(STARTS_AT, Date.parse("2027-01-05T23:59:59+09:00")), false);
  assert.equal(isMetaMemberMatchingActive(STARTS_AT, Date.parse(STARTS_AT)), true);
  assert.equal(formatMetaMemberMatchingStart(null), null);
  assert.equal(formatMetaMemberMatchingStart(STARTS_AT), "2027년 1월 6일부터는");
  for (const options of [{ startsAt: null }, { startsAt: STARTS_AT, now: Date.parse("2027-01-05T00:00:00+09:00") }]) {
    const page = await openPage();
    await page.sync(MEMBER, options);
    assert.deepEqual(page.queue(), [["init", "27962792746720705"], ["init", "1648318823270330"], ["track", "PageView"]]);
  }
});

test("회원 매칭: 로그인한 채 들어오면 SDK를 기다렸다가 첫 방문 기록부터 두 픽셀에 함께 보낸다", async () => {
  const page = await openPage({ waitForMember: true });
  assert.equal(page.scripts.length, 0);
  await page.sync(MEMBER);
  assert.equal(page.scripts.length, 1);
  assert.deepEqual(page.queue(), [
    ["init", "27962792746720705", HASHED],
    ["init", "1648318823270330", HASHED],
    ["track", "PageView"],
  ]);
  await page.sync(MEMBER);
  assert.equal(page.scripts.length, 1);
  assert.equal(page.queue().length, 3);
});

test("회원 매칭: 동의하지 않은 회원·비회원은 해시 없이 그대로 보낸다", async () => {
  const page = await openPage({ waitForMember: true });
  await page.sync(null);
  assert.equal(page.scripts.length, 1);
  assert.deepEqual(page.queue().filter(([method]) => method === "init").map((args) => args.length), [2, 2]);
});

test("회원 매칭: 사이트 안에서 로그인하면 그때부터 싣고, 로그아웃하면 새로고침 전까지 전송을 멈춘다", async () => {
  const page = await openPage();
  await page.sync(null);
  const calls = page.runSdk();
  await page.sync(MEMBER);
  assert.deepEqual(calls, [["init", "27962792746720705", HASHED], ["init", "1648318823270330", HASHED]]);
  await page.sync(null);
  assert.deepEqual(calls.at(-1), ["consent", "revoke"]);
  await page.sync({ email: "other@example.com" });
  assert.equal(calls.length, 3);
});

test("회원 매칭: 해시를 만드는 사이 로그아웃하면 싣지 않는다", async () => {
  const page = await openPage();
  const calls = page.runSdk();
  await Promise.all([page.sync(MEMBER), page.sync(null)]);
  assert.deepEqual(calls, []);
});
