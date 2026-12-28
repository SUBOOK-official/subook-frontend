import test from "node:test";
import assert from "node:assert/strict";
import { homeHeroSlides, homeShortcuts, ilseongCard, showsIlseongShortcut } from "./ilseongHome.js";

test("일성월심 바로가기를 수북x전일 바로 왼쪽에 한 번만 표시한다", () => {
  const themes = ["수북x전일", "시대관", "강대관", "일성월심"].map((title, id) => ({ id, title }));
  const links = homeShortcuts(themes, "logo.png", true);
  assert.deepEqual(links.map(({ title }) => title), ["일성월심", "수북x전일", "시대관", "강대관"]);
  assert.equal(links[0].image_url, "logo.png");
  assert.equal(links[0].href, "/ilseong-wolsim");
  assert.equal(links[1], themes[0]);
  assert.equal(links[2], themes[1]);
  assert.equal(homeShortcuts([], "logo.png", true)[0].title, "일성월심");
});

test("판매를 열기 전에는 일성월심 바로가기를 놓지 않고 나머지 순서는 그대로 둔다", () => {
  const themes = ["수북x전일", "시대관", "일성월심"].map((title) => ({ title }));
  for (const state of ["closed", "scheduled", "preview"]) assert.equal(showsIlseongShortcut({ state }), false);
  assert.equal(showsIlseongShortcut(null), false);
  assert.equal(showsIlseongShortcut({ state: "on_sale" }), true);
  assert.equal(showsIlseongShortcut({ state: "sold_out" }), true);
  assert.deepEqual(homeShortcuts(themes, "logo.png", false).map(({ title }) => title), ["수북x전일", "시대관"]);
});

test("수북 × 전일의 위치가 바뀌어도 다른 바로가기 순서를 유지한다", () => {
  const themes = ["시대관", "수북 × 전일", "강대관"].map((title) => ({ title }));
  assert.deepEqual(homeShortcuts(themes, "logo.png", true).map(({ title }) => title),
    ["시대관", "일성월심", "수북 × 전일", "강대관"]);
});

test("전일 모의고사 3종만 제외하고 일성월심 3장을 맨 앞에 순서대로 배치한다", () => {
  const slides = [
    { productId: 2371 }, { productId: 2317 }, { productId: "2370" },
    { productId: 1256 }, { productId: 2437 }, { href: "/event/jeon-il" }, { href: "/faq" },
  ];
  const images = ["first.png", "second.png", "third.png"];
  const result = homeHeroSlides(slides, images);
  const first = result.slice(0, 3);
  assert.deepEqual(first.map(({ imageDesktop }) => imageDesktop), images);
  assert.equal(new Set(first.map(({ id }) => id)).size, 3);
  assert.deepEqual(first.map(({ href }) => href), [
    "/ilseong-wolsim#sale", "/ilseong-wolsim", "/ilseong-wolsim#order",
  ]);
  assert.match(first[0].imageAlt, /멘토링/);
  assert.match(first[1].imageAlt, /8주/);
  assert.match(first[2].imageAlt, /259,000원/);
  assert.deepEqual(result.slice(3), [slides[1], slides[3], slides[5], slides[6]]);
  assert.deepEqual(homeHeroSlides(slides, []), result.slice(3));
});

test("교재 목록의 일성월심 카드는 전용 페이지로 열리고 가격·재고는 상품 값 그대로다", () => {
  const product = { id: 3132, title: "일성월심 8주 패키지", brand: "기타", subject: "기타", price: 259000, isSoldOut: false };
  const card = ilseongCard(product);
  assert.equal(card.detailPath, "/ilseong-wolsim");
  assert.deepEqual(card.product, { ...product, brand: "일성월심", subject: "전과목" });
  assert.equal(product.brand, "기타");
  assert.ok(card.summaryText);
});
