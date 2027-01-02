import {
  offerClosedLabel, optionPrice, setOriginalPrice, setPrice, won,
} from "../src/lib/ilseongOrder.js";
import { ILSEONG_PAGE_META, ILSEONG_PRODUCT_IMAGES, ilseongJsonLd } from "../src/lib/ilseongPageMeta.js";
import { faqGroups } from "../src/pages/ilseong-wolsim/faqGroups.js";
import {
  authorsIntro, nameMeanings, orderItems, recommendations, routineSteps, setBenefits,
} from "../src/pages/ilseong-wolsim/packageText.js";
import { solutions, solutionsIntro, solutionsTitle } from "../src/pages/ilseong-wolsim/solutionSamples.js";
import { questions, subjects } from "../src/pages/ilseong-wolsim/subjects.js";
import { ILSEONG_SHIPPING_FEE } from "../../../packages/shared-domain/src/shipping.js";
import { applyPageMeta, escapeHtml as e } from "./sellGuideHtml.js";

const SITE_ORIGIN = "https://subook.kr";
const PAGE_URL = `${SITE_ORIGIN}${ILSEONG_PAGE_META.canonicalPath}`;
// 전용 페이지에서 큰 상품 사진을 검색 결과 미리보기로 쓸 수 있게 한다.
const ROBOTS = `<meta name="robots" content="index, follow, max-image-preview:large" />`;

const list = (items) => `<ul>${items.map((item) => `<li>${item}</li>`).join("\n")}</ul>`;
const pairs = (rows) => `<dl>${rows.map(([term, detail]) => `<dt>${e(term)}</dt><dd>${e(detail)}</dd>`).join("\n")}</dl>`;

// 화면에 보이는 문구만 싣는다. 화면에 없는 설명이나 검색어를 여기에만 넣으면 숨은 문구로 불이익을 받는다.
export function renderIlseongBody(offer) {
  const discount = Math.round((1 - setPrice / setOriginalPrice) * 100);
  return `<header>수북 SUBOOK</header>
<main>
  <h1>일성월심</h1>
  <p>과목별 하루 20분, 8주 완성<br />수능 전과목·전범위 완벽 대비 학습지 SET</p>
  <p><img src="${ILSEONG_PRODUCT_IMAGES[1]}" width="1200" height="900" alt="일성월심 전과목 학습지 32권, 영어 단어장, 학습 굿즈 10종과 수학 도착편 워크북(선택)" /></p>
  <section id="overview"><h2>한 상자로 완성하다, 2028 수능 스타트 SET</h2>
    ${pairs(nameMeanings.map(([character, gloss, reading, meaning]) => [`${character} ${gloss} ${reading}`, meaning]))}
    <p>하루의 성취가 쌓여, 깊은 결실이 되도록 고등학생을 위한 8주 학습지</p>
  </section>
  <section id="set"><h2>일성월심 SET 구성</h2>
    ${list(setBenefits.map((parts) => e(parts.join(""))))}
  </section>
  <section id="authors"><h2>일성월심 집필진</h2>
    <p>${e(authorsIntro)}</p>
  </section>
  <section id="routine"><h2>과목별 하루 20분 완성</h2>
    <h3>뽀모도로 공부법, 이렇게 해보세요</h3>
    <ol>${routineSteps.map(({ title, text }) => `<li><h4>${e(title)}</h4><p>${e(text)}</p></li>`).join("\n")}</ol>
  </section>
  <section id="curriculum"><h2>과목별 상세 구성</h2>
    <p>국어·수학·통합사회·통합과학은 주차별로 한 권씩, 영어는 매일 25개의 단어를 8주간 학습해요.</p>
    ${Object.entries(subjects).map(([id, { label, title, description, schedule }]) => `<section>
      <h3>${e(label)}${id === "arrival" ? " (선택)" : ""}</h3>
      <p>${e(title)}</p>
      <p>${e(description)}</p>
      ${pairs(schedule)}
    </section>`).join("\n    ")}
  </section>
  <section id="solutions"><h2>${solutionsTitle.join(" ")}</h2>
    <p>${e(solutionsIntro.map((parts) => parts.join("")).join(" "))}</p>
    ${pairs(Object.entries(solutions).map(([id, { week, number, trap, answers }]) =>
      [`${subjects[id].label} ${week}주차 ${number}`, `${answers[trap - 1][0]}. ${answers[trap - 1][1].join(" ")}`]))}
  </section>
  <section id="questions"><h2>2028 수능 개정, 융합형 변형 문항</h2>
    ${Object.entries(questions).map(([id, { page, connections, choices, answer, explanation }]) => `<section>
      <h3>${e(subjects[id].label)} 8주차 ${page}쪽</h3>
      <p>${e(connections.map((parts) => parts.join("")).join(" "))}</p>
      ${choices ? `<details><summary>선택지</summary><ol>${choices.map((choice) => `<li>${e(choice)}</li>`).join("")}</ol></details>` : ""}
      <details><summary>정답과 해설</summary>
        <p>정답 ${e(answer)}</p>
        ${explanation.map((text) => `<p>${e(text)}</p>`).join("")}
      </details>
    </section>`).join("\n    ")}
  </section>
  <section id="recommend"><h2>이런 학생들에게 추천해요</h2>
    <table><thead><tr><th scope="col">이런 고민이 있다면?</th><th scope="col">일성월심 학습지</th></tr></thead>
    <tbody>${recommendations.map(([concern, description, result]) =>
      `<tr><th scope="row">${e(concern)}</th><td>${e(`${description} ${result}`)}</td></tr>`).join("\n")}</tbody></table>
  </section>
  <section id="order"><h2>2028 수능 스타트 SET 일성월심 학습지</h2>
    ${list(orderItems.map(([name, detail]) => `${e(name)}${detail ? `<p>${e(detail)}</p>` : ""}`))}
    <p>${discount}% 할인 <s>${won(setOriginalPrice)}</s> <strong>${won(setPrice)}</strong></p>
    <p>수학 도착편 워크북 추가 +${won(offer?.workbook && offer.base ? offer.workbook.price - offer.base.price : optionPrice)}</p>
    <p>배송비 ${won(offer?.shippingFee ?? ILSEONG_SHIPPING_FEE)} 별도</p>
    <p>${offerClosedLabel(offer) ?? `<a href="${PAGE_URL}#order">지금 바로 구매하기</a>`}</p>
  </section>
  <section id="faq"><h2>자주 묻는 질문</h2>
    ${faqGroups.map(({ title, questions: items }) => `<h3>${e(title)}</h3>
    ${items.map(([question, ...paragraphs]) => `<details><summary>${e(question)}</summary>${paragraphs.map((text) => `<p>${e(text)}</p>`).join("")}</details>`).join("\n    ")}`).join("\n    ")}
  </section>
</main>
<footer><a href="${PAGE_URL}/refund">일성월심 환불정책</a></footer>`;
}

// 방문자용 초기 HTML. 카카오톡·SNS 공유 미리보기와 검색 결과에 이 페이지의 제목·그림이 나오게 하고,
// 스크립트를 실행하지 않는 곳에도 같은 본문을 보여 준다.
// headTags: 첫 화면 그림과 이 페이지의 코드를 먼저 받게 하는 선로딩 태그(vite.config.js가 빌드 결과에서 만든다)
export function buildIlseongPage(indexHtml, headTags = "") {
  const html = indexHtml
    // 홈 첫 배너 선로딩과 중고 거래 중심의 공통 키워드는 이 페이지와 맞지 않아 뺀다.
    .replace(/<link\b[^>]*rel="preload"[^>]*hero-banner-1[^>]*>\s*/gi, "")
    .replace(/<meta\b[^>]*name="keywords"[^>]*>\s*/i, "")
    .replace("<title>", () => `${headTags}${ROBOTS}\n    <title>`);
  return applyPageMeta(html, { ...ILSEONG_PAGE_META, body: renderIlseongBody() });
}

// 검색로봇·공유 미리보기용 문서. offer를 모르면 상품 가격·재고 정보만 빠지고 본문은 그대로 나간다.
export function renderIlseongDocument(offer) {
  const title = e(`${ILSEONG_PAGE_META.title} | 수북 SUBOOK`);
  const description = e(ILSEONG_PAGE_META.description);
  const image = `${SITE_ORIGIN}${ILSEONG_PAGE_META.image}`;
  return `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="icon" type="image/png" sizes="64x64" href="${SITE_ORIGIN}/favicon.png" />
    <link rel="apple-touch-icon" sizes="180x180" href="${SITE_ORIGIN}/apple-touch-icon.png" />
    <title>${title}</title>
    <meta name="description" content="${description}" />
    ${ROBOTS}
    <link rel="canonical" href="${PAGE_URL}" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:site_name" content="수북 SUBOOK" />
    <meta property="og:locale" content="ko_KR" />
    <meta property="og:url" content="${PAGE_URL}" />
    <meta property="og:image" content="${image}" />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${title}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${description}" />
    <meta name="twitter:image" content="${image}" />
    <script type="application/ld+json">${JSON.stringify(ilseongJsonLd(offer)).replace(/</g, "\\u003c")}</script>
  </head>
  <body>${renderIlseongBody(offer)}</body>
</html>
`;
}
