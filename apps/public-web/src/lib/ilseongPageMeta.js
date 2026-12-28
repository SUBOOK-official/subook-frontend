import { ILSEONG_SHIPPING_FEE } from "../../../../packages/shared-domain/src/shipping.js";
import { setPrice } from "./ilseongOrder.js";

const SITE_ORIGIN = "https://subook.kr";
const PAGE_URL = `${SITE_ORIGIN}/ilseong-wolsim`;

// 일성월심 전용 페이지의 제목·설명·공유 그림. 화면(usePageMeta), 빌드 때 만드는 초기 HTML(build/ilseongHtml.js),
// 검색로봇용 문서(api/prerender-ilseong.js)가 함께 쓴다.
// 설명은 네이버 URL 검사 기준인 80자를 넘기지 않는다. 검색 순위 때문에 제목을 자주 바꾸지 않는다.
export const ILSEONG_PAGE_META = {
  title: "일성월심 학습지 | 2028 수능 전과목 8주 완성",
  description: "국어·수학·통합사회·통합과학 학습지 32권과 영어 단어장, 굿즈 10종. 과목별 하루 20분, 8주 동안 공부하는 2028 수능 대비 SET",
  canonicalPath: "/ilseong-wolsim",
  image: "/og-ilseong-wolsim.jpg",
};

// 화면의 전체 구성 사진을 비율별로 담은 파일. 구글 권장 비율(1:1, 4:3, 16:9)
export const ILSEONG_PRODUCT_IMAGES = ["1x1", "4x3", "16x9"].map((ratio) => `${SITE_ORIGIN}/ilseong/package-${ratio}.jpg`);

const krw = (value) => ({ "@type": "MonetaryAmount", value, currency: "KRW" });
const days = (minValue, maxValue) => ({ "@type": "QuantitativeValue", minValue, maxValue, unitCode: "DAY" });

/**
 * 검색 결과에 가격·재고를 보여 주는 구조화 데이터. 가격과 재고는 판매 정보(parseIlseongOffer)를 따른다.
 * 판매 정보를 못 읽었으면 틀린 재고를 알리지 않도록 상품은 빼고 이동 경로만 돌려준다.
 * 정가·후기 별점은 넣지 않는다: 구글은 실제로 그 값에 팔던 가격과 실구매 후기만 허용한다.
 * 배송·반품 값은 자주 묻는 질문(faqGroups.js)과 환불정책(IlseongRefundPage.jsx)의 안내와 같아야 한다.
 */
export function ilseongJsonLd(offer) {
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "수북 SUBOOK", item: `${SITE_ORIGIN}/` },
      { "@type": "ListItem", position: 2, name: "일성월심 학습지", item: PAGE_URL },
    ],
  };
  if (!offer) return [breadcrumb];

  const isOnSale = offer.state === "on_sale" && Boolean(offer.base || offer.workbook);
  return [{
    "@context": "https://schema.org",
    "@type": "Product",
    name: "일성월심 학습지 2028 수능 스타트 SET",
    description: ILSEONG_PAGE_META.description,
    url: PAGE_URL,
    image: ILSEONG_PRODUCT_IMAGES,
    ...(offer.productId ? { sku: String(offer.productId) } : {}),
    brand: { "@type": "Brand", name: "일성월심" },
    category: "수능 학습지",
    offers: {
      "@type": "Offer",
      url: PAGE_URL,
      priceCurrency: "KRW",
      price: (offer.base ?? offer.workbook)?.price ?? setPrice,
      itemCondition: "https://schema.org/NewCondition",
      availability: isOnSale ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      seller: { "@type": "Organization", name: "수북 SUBOOK" },
      shippingDetails: {
        "@type": "OfferShippingDetails",
        shippingRate: krw(offer.shippingFee ?? ILSEONG_SHIPPING_FEE),
        shippingDestination: { "@type": "DefinedRegion", addressCountry: "KR" },
        deliveryTime: {
          "@type": "ShippingDeliveryTime",
          handlingTime: days(1, 2),
          transitTime: days(2, 3),
        },
      },
      hasMerchantReturnPolicy: {
        "@type": "MerchantReturnPolicy",
        applicableCountry: "KR",
        returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
        merchantReturnDays: 7,
        returnMethod: "https://schema.org/ReturnByMail",
        returnFees: "https://schema.org/ReturnShippingFees",
        returnShippingFeesAmount: krw(8000),
      },
    },
  }, breadcrumb];
}
