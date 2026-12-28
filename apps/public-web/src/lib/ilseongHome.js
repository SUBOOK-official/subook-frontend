import { FEATURED_PRODUCTS } from "./publicFeaturedProducts.js";

const ILSEONG_PATH = "/ilseong-wolsim";

// 홈 교재 목록의 일성월심 카드: 전용 페이지로 열고, 필터 값인 "기타" 대신 이름표와 뒷면 소개를 붙인다
export const ilseongCard = (product) => ({
  detailPath: ILSEONG_PATH,
  product: { ...product, brand: "일성월심", subject: "전과목" },
  summaryText: "과목별 하루 20분, 8주 완성. 전과목 학습지 32권, 영어 단어장, 학습 굿즈 10종으로 수능 전과목·전범위를 대비하는 학습지 SET예요.",
});

const ilseongPromotions = [
  {
    anchor: "#sale",
    imageAlt: "일성월심 누적 판매액 1억 돌파 기념 이벤트. 선착순 100명 연세대 선배와 1:1 멘토링, 12월 27일부터 1월 5일까지 67% 할인",
  },
  {
    anchor: "",
    imageAlt: "일성월심 2028 수능 대비 학습지 SET. 과목별 하루 20분, 8주 만에 전과목·전범위 완성",
  },
  {
    anchor: "#order",
    imageAlt: "일성월심 학습지 32권, 영어 VOCA 1,200단어, 학습 굿즈 10종과 일성월심 앱 PDF 필기. 784,000원에서 259,000원으로 할인, 지금 바로 구매하기",
  },
];
const jeonilExamIds = new Set(
  FEATURED_PRODUCTS.filter(({ key }) => ["j1-mini", "j1-full", "j1-mini-10"].includes(key))
    .map(({ productId }) => String(productId)),
);

// 일성월심 바로가기는 판매를 연 뒤에만 놓는다(다 팔려도 남긴다). 판매 전·판매 중지 때는 보이지 않는다.
export const showsIlseongShortcut = (offer) => offer?.state === "on_sale" || offer?.state === "sold_out";

export function homeShortcuts(themes, logo, showIlseong) {
  const links = themes.filter(({ title }) => title.trim() !== "일성월심");
  if (!showIlseong) return links;
  const jeonilIndex = links.findIndex(({ title }) => /^수북\s*[x×]\s*전일$/i.test(title.trim()));
  links.splice(Math.max(0, jeonilIndex), 0, {
    id: "ilseong-wolsim", title: "일성월심", image_url: logo, href: ILSEONG_PATH,
  });
  return links;
}

export function homeHeroSlides(slides, images) {
  const banners = images.map((imageDesktop, index) => ({
    id: `ilseong-wolsim-${index + 1}`,
    imageDesktop,
    imageAlt: ilseongPromotions[index].imageAlt,
    href: ILSEONG_PATH + ilseongPromotions[index].anchor,
  }));
  return [...banners, ...slides.filter(({ productId }) => !jeonilExamIds.has(String(productId)))];
}
