import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { ILSEONG_APP_PRODUCT_CODE } from "../../../../packages/shared-domain/src/ilseongApp.js";
import homeHandler from "../../api/prerender-home.js";
import ilseongHandler from "../../api/prerender-ilseong.js";
import productHandler from "../../api/prerender-product.js";
import sitemapHandler from "../../api/sitemap-products.js";
import { buildIlseongPage } from "../../build/ilseongHtml.js";
import { buildSellGuidePages } from "../../build/sellGuideHtml.js";
import { faqGroups } from "../pages/ilseong-wolsim/faqGroups.js";
import { orderItems } from "../pages/ilseong-wolsim/packageText.js";
import { questions as examQuestions, subjects } from "../pages/ilseong-wolsim/subjects.js";
import { ILSEONG_PAGE_META, ilseongJsonLd } from "./ilseongPageMeta.js";
import { SELL_GUIDE_META, SELL_GUIDE_FAQS } from "./sellGuideContent.js";

const indexHtml = readFileSync(new URL("../../index.html", import.meta.url), "utf8");

function responseRecorder() {
  return {
    headers: {}, code: null, body: null,
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.code = code; return this; },
    send(body) { this.body = body; },
    json(body) { this.body = body; },
    end() {},
  };
}

function configureHomeTest(t, fetchImpl) {
  const env = { SUPABASE_URL: "https://example.invalid", SUPABASE_ANON_KEY: "test-only" };
  for (const [key, value] of Object.entries(env)) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
  }
  t.mock.method(globalThis, "fetch", fetchImpl);
}

test("홈 검색 문서는 현재 BEST와 판매 안내를 제공하고 삭제한 홈 영역은 수집하지 않는다", async (t) => {
  const calls = [];
  configureHomeTest(t, async (_url, options) => {
    calls.push(JSON.parse(options.body));
    return Response.json([
      { product_id: 376, title: '<script>alert("x")</script> 교재', price: 12000, available_option_count: 1 },
      { product_id: 376, title: "중복 교재", price: 12000 },
    ]);
  });
  const res = responseRecorder();
  await homeHandler({ method: "GET" }, res);
  assert.equal(res.code, 200);
  assert.deepEqual(calls, [{ p_sort: "popular", p_limit: 12, p_offset: 0 }]);
  const body = res.body.split("<body>")[1];
  assert.match(body, /최근 30일, 가장 많은 주문에서 선택한 교재/);
  assert.match(body, /풀지않은 교재를 쉽게 판매하고 싶으신가요/);
  assert.match(body, /href="https:\/\/subook.kr\/sell"/);
  assert.match(body, /href="https:\/\/subook.kr\/ilseong-wolsim"/);
  assert.doesNotMatch(body, /신규 입고|따끈따끈|시리즈별 교재|강사별 교재|집에 쌓인 교재|현재 판매 중인 검수 완료/);
  assert.match(body, /&lt;script&gt;/);
  assert.doesNotMatch(body, /<script>|중복 교재/);
  assert.equal(res.headers.Vary, "User-Agent");
  // Meta 도메인 인증 태그는 사람용 index.html과 검색로봇용 홈 응답에 같은 값으로 있어야 한다.
  const verification = /<meta name="facebook-domain-verification" content="([a-z0-9]+)" \/>/;
  const head = res.body.split("<body>")[0];
  assert.match(head, verification);
  assert.equal(verification.exec(head)[1], verification.exec(indexHtml)[1]);
});

test("홈 조회의 일시 장애는 재시도하고 계속 실패하면 빈 홈 대신 503을 반환한다", async (t) => {
  let attempts = 0;
  configureHomeTest(t, async () => { attempts += 1; return new Response("unavailable", { status: 503 }); });
  const res = responseRecorder();
  await homeHandler({ method: "GET" }, res);
  assert.equal(attempts, 2);
  assert.equal(res.code, 503);
  assert.equal(res.headers["Cache-Control"], "no-store");
});

test("홈 재시도가 성공하면 정상 문서를 제공한다", async (t) => {
  let attempts = 0;
  configureHomeTest(t, async () => ++attempts === 1
    ? new Response("unavailable", { status: 502 }) : Response.json([]));
  const res = responseRecorder();
  await homeHandler({ method: "GET" }, res);
  assert.equal(attempts, 2);
  assert.equal(res.code, 200);
  assert.match(res.body, /<h1>수북 SUBOOK/);
  assert.doesNotMatch(res.body, /noindex/);
});

test("판매 안내의 초기 HTML은 사람과 검색로봇 모두 고유 메타와 대표 주소를 가진다", () => {
  const { clientHtml, crawlerHtml } = buildSellGuidePages(indexHtml);
  for (const html of [clientHtml, crawlerHtml]) {
    assert.match(html, /<title>교재 판매 안내 \| 수북 SUBOOK<\/title>/);
    assert.match(html, /<link rel="canonical" href="https:\/\/subook.kr\/sell"/);
    assert.match(html, /<meta property="og:url" content="https:\/\/subook.kr\/sell"/);
    assert.ok(html.includes(SELL_GUIDE_META.description));
    assert.match(html, /name="naver-site-verification"/);
    assert.doesNotMatch(html, /<link rel="canonical" href="https:\/\/subook.kr\/"/);
    assert.doesNotMatch(html, /noindex/);
  }
  assert.match(clientHtml, /<div id="root"><\/div>/);
  assert.match(clientHtml, /<script type="module" src="\/src\/main.jsx"><\/script>/);
  assert.match(clientHtml, /<noscript><header>/);
  assert.doesNotMatch(crawlerHtml, /id="root"|<noscript>|type="module"|gtag\(/);
});

test("판매 안내의 비용·조건·FAQ를 검색 문서에 보존하고 삭제한 정책 전환 문구는 넣지 않는다", () => {
  const { crawlerHtml } = buildSellGuidePages(indexHtml);
  assert.match(crawlerHtml, /2026·2027 교재/);
  assert.match(crawlerHtml, /<dd>45%<\/dd>/);
  assert.match(crawlerHtml, /<dd>50%<\/dd>/);
  assert.match(crawlerHtml, /박스당 5,000원/);
  assert.match(crawlerHtml, /매월 1일/);
  assert.match(crawlerHtml, /href="\/pickup\/new"/);
  assert.doesNotMatch(crawlerHtml, /변경된 수수료는 정책 시행/);
  for (const faq of SELL_GUIDE_FAQS) {
    assert.ok(crawlerHtml.includes(faq.question));
    assert.ok(crawlerHtml.includes(faq.answer));
  }
});

test("초기 템플릿에 필수 메타가 없어지면 잘못된 문서를 배포하지 않고 빌드를 중단한다", () => {
  assert.throws(() => buildSellGuidePages(indexHtml.replace(/<link rel="canonical"[^>]*>/, "")), /canonical 없음/);
});

test("일성월심 전용 페이지를 공유하면 이 페이지의 제목·주소·그림이 나온다", () => {
  const html = buildIlseongPage(indexHtml);
  assert.ok(html.includes(`<title>${ILSEONG_PAGE_META.title} | 수북 SUBOOK</title>`));
  // 네이버 URL 검사는 80자를 넘는 설명을 경고한다.
  assert.ok(ILSEONG_PAGE_META.description.length <= 80);
  assert.equal(html.match(/<title>/g).length, 1);
  // 중고 거래 중심의 공통 키워드는 새 학습지 페이지에 싣지 않는다.
  assert.doesNotMatch(html, /name="keywords"/);
  assert.match(html, /<link rel="canonical" href="https:\/\/subook.kr\/ilseong-wolsim"/);
  const image = html.match(/<meta property="og:image" content="https:\/\/subook.kr(\/[^"]+)"/)[1];
  assert.ok(readFileSync(new URL(`../../public${image}`, import.meta.url)).length > 0);
  assert.ok(html.includes(`<meta name="twitter:image" content="https://subook.kr${image}"`));
  assert.match(html, /<div id="root"><\/div>/);
  assert.doesNotMatch(html, /noindex/);
  // 홈 배너 선로딩은 홈에만 남긴다.
  assert.match(indexHtml, /rel="preload"[^>]*hero-banner-1/);
  assert.doesNotMatch(html, /hero-banner-1/);
  const { rewrites } = JSON.parse(readFileSync(new URL("../../vercel.deploy.json", import.meta.url), "utf8"));
  const index = rewrites.findIndex((rule) => rule.source === "/ilseong-wolsim" && !rule.has);
  assert.equal(rewrites[index].destination, "/ilseong-page.html");
  assert.ok(index < rewrites.findIndex((rule) => rule.source === "/:path*"));
});

test("끝에 /가 붙은 주소는 모든 페이지에서 /를 뗀 대표 주소로 옮긴다", () => {
  const config = JSON.parse(readFileSync(new URL("../../vercel.deploy.json", import.meta.url), "utf8"));
  assert.equal(config.trailingSlash, false);
  assert.ok(config.redirects.every(({ source }) => !source.endsWith("/")));
});

const offerRow = (state, stock = 50) => ({
  state, product_id: 3132, title: "일성월심 8주 패키지", shipping_fee: 3500,
  options: [
    { option: "", book_id: 1, price: 259000, original_price: 784000, stock },
    { option: "수학 도착편 워크북 포함", book_id: 2, price: 274000, original_price: 799000, stock },
  ],
});
const readJsonLd = (html) => JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)[1]);

test("일성월심 검색 문서는 화면과 같은 본문과 지금의 가격·재고를 담는다", async (t) => {
  let row = offerRow("on_sale");
  configureHomeTest(t, async (url, options) => {
    assert.match(url, /\/rpc\/get_ilseong_package_offer$/);
    assert.deepEqual(JSON.parse(options.body), { p_app_product_code: ILSEONG_APP_PRODUCT_CODE });
    return Response.json(row);
  });
  const res = responseRecorder();
  await ilseongHandler({ method: "GET" }, res);
  assert.equal(res.code, 200);
  assert.equal(res.headers.Vary, "User-Agent");
  assert.match(res.headers["Cache-Control"], /s-maxage=600/);
  assert.equal(res.body.match(/<h1>/g).length, 1);
  assert.doesNotMatch(res.body, /undefined|\[object|noindex|<noscript>|type="module"/);
  for (const { questions } of faqGroups) {
    for (const texts of questions) for (const text of texts) assert.ok(res.body.includes(text), text);
  }
  for (const texts of orderItems) for (const text of texts) assert.ok(res.body.includes(text), text);
  for (const { title, description } of Object.values(subjects)) {
    assert.ok(res.body.includes(title) && res.body.includes(description), title);
  }
  for (const { choices = [], answer, explanation } of Object.values(examQuestions)) {
    assert.ok(res.body.includes(`정답 ${answer}`));
    for (const text of [...choices, ...explanation]) assert.ok(res.body.includes(text), text);
  }
  // 앱 이름은 「일성월심 앱」 하나만 쓴다.
  assert.doesNotMatch(res.body, /수북 앱|수북 APP|전용 앱|전용 APP/);

  const [product, breadcrumb] = readJsonLd(res.body);
  assert.equal(product["@type"], "Product");
  assert.equal(product.offers.price, 259000);
  assert.equal(product.offers.priceCurrency, "KRW");
  assert.equal(product.offers.availability, "https://schema.org/InStock");
  assert.equal(product.offers.shippingDetails.shippingRate.value, 3500);
  assert.equal(breadcrumb["@type"], "BreadcrumbList");
  for (const image of product.image) {
    assert.ok(readFileSync(new URL(`../../public${new URL(image).pathname}`, import.meta.url)).length > 0);
  }
  // 실구매 여부를 확인하지 않은 후기와, 그 값에 팔린 적을 확인하지 않은 정가는 상품 정보로 알리지 않는다.
  assert.doesNotMatch(JSON.stringify(product), /aggregateRating|"review"|784000/);

  row = offerRow("sold_out", 0);
  const soldOut = responseRecorder();
  await ilseongHandler({ method: "GET" }, soldOut);
  assert.equal(readJsonLd(soldOut.body)[0].offers.availability, "https://schema.org/OutOfStock");
  assert.match(soldOut.body, /품절되었어요/);
  assert.doesNotMatch(soldOut.body, /지금 바로 구매하기/);
});

test("판매 정보를 못 읽어도 일성월심 본문은 나가고 틀린 재고는 알리지 않는다", async (t) => {
  let attempts = 0;
  configureHomeTest(t, async () => { attempts += 1; return new Response("unavailable", { status: 503 }); });
  t.mock.method(console, "error", () => {});
  const res = responseRecorder();
  await ilseongHandler({ method: "GET" }, res);
  assert.equal(attempts, 2);
  assert.equal(res.code, 200);
  assert.equal(res.headers["Cache-Control"], "no-store");
  assert.match(res.body, /자주 묻는 질문/);
  assert.deepEqual(readJsonLd(res.body).map((item) => item["@type"]), ["BreadcrumbList"]);
  assert.deepEqual(ilseongJsonLd(null).map((item) => item["@type"]), ["BreadcrumbList"]);
});

test("검색로봇 판별식은 모든 rewrite와 미들웨어에서 같다", () => {
  const { rewrites } = JSON.parse(readFileSync(new URL("../../vercel.deploy.json", import.meta.url), "utf8"));
  const patterns = rewrites.flatMap(({ has = [] }) => has.map(({ value }) => value));
  assert.ok(patterns.length >= 7);
  assert.equal(new Set(patterns).size, 1);
  const middleware = readFileSync(new URL("../../middleware.js", import.meta.url), "utf8");
  const bots = /\/\((yeti[^)]+)\)\/i/.exec(middleware)[1].replaceAll("\\/", "/");
  assert.equal(patterns[0], `(?i).*(${bots}).*`);

  const page = rewrites.filter(({ source }) => source === "/ilseong-wolsim");
  assert.deepEqual(page.map(({ destination }) => destination), ["/api/prerender-ilseong", "/ilseong-page.html"]);
});

test("일성월심 패키지의 상품 주소는 검색로봇도 전용 페이지로 보내고 상품 사이트맵에서 뺀다", async (t) => {
  const packageQueries = [];
  configureHomeTest(t, async (url) => {
    if (url.includes("/ilseong_app_products?")) {
      packageQueries.push(url);
      return Response.json(url.includes("product_id=eq.199&") ? [] : [{ product_id: 3132 }]);
    }
    if (url.includes("/products?select=")) {
      return Response.json([{ id: 199, updated_at: null }, { id: 3132, updated_at: null }]);
    }
    if (url.includes("/products?")) return Response.json([{ id: 199, title: "중고 교재", is_listed: true }]);
    if (url.includes("/books?")) {
      return Response.json([{ price: 8000, condition_grade: "S", option: null, status: "on_sale", is_public: true }]);
    }
    return Response.json([]);
  });

  const packageRes = responseRecorder();
  await productHandler({ method: "GET", query: { id: "3132" } }, packageRes);
  assert.equal(packageRes.code, 301);
  assert.equal(packageRes.headers.Location, "https://subook.kr/ilseong-wolsim");

  const bookRes = responseRecorder();
  await productHandler({ method: "GET", query: { id: "199" } }, bookRes);
  assert.equal(bookRes.code, 200);
  assert.match(bookRes.body, /<link rel="canonical" href="https:\/\/subook.kr\/store\/199"/);

  const sitemapRes = responseRecorder();
  await sitemapHandler({ method: "GET" }, sitemapRes);
  assert.equal(sitemapRes.code, 200);
  assert.match(sitemapRes.body, /\/store\/199</);
  assert.doesNotMatch(sitemapRes.body, /\/store\/3132</);

  // 서버 함수는 공용 코드를 불러올 수 없어 상품 코드를 복제해 둔다. 원본과 어긋나면 여기서 잡는다.
  assert.equal(packageQueries.length, 3);
  assert.ok(packageQueries.every((url) => url.includes(`app_product_code=eq.${ILSEONG_APP_PRODUCT_CODE}`)));
});

test("판매 안내 rewrite는 검색로봇·방문자 문서를 SPA fallback보다 먼저 선택한다", () => {
  const config = JSON.parse(readFileSync(new URL("../../vercel.deploy.json", import.meta.url), "utf8"));
  const sell = config.rewrites.filter((rule) => rule.source === "/sell");
  assert.equal(sell.length, 2);
  const uaRule = sell[0].has.find((condition) => condition.key === "user-agent");
  const bot = new RegExp(uaRule.value.replace("(?i)", ""), "i");
  assert.ok(bot.test("Mozilla/5.0 (compatible; Yeti/1.1; +http://naver.me/spd)"));
  assert.ok(!bot.test("Mozilla/5.0 Chrome/140 Safari/537.36"));
  assert.equal(sell[0].destination, "/sell-crawler.html");
  assert.equal(sell[1].destination, "/sell-page.html");
  assert.ok(config.rewrites.indexOf(sell[1]) < config.rewrites.findIndex((rule) => rule.source === "/:path*"));
});
