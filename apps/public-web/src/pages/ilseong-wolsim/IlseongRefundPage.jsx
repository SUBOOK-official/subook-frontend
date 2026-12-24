import { Link } from "react-router-dom";
import ContentContainer from "../../components/ContentContainer";
import PublicPageFrame from "../../components/PublicPageFrame";
import { ChevronLeftIcon } from "../../components/icons";
import { KAKAO_CHANNEL_URL } from "../../lib/supportChannels";
import { usePageMeta } from "../../lib/usePageMeta";
import IlseongFooter from "./IlseongFooter";
import "../PublicPolicyPage.css";

const refundSections = [
  [
    "주문을 취소하거나 환불하고 싶어요.",
    "주문자 성함, 전화번호, 구매 날짜, 취소 또는 환불 사유를 첨부하여 수북 카카오톡 채널로 문의해 주세요.",
    "실물 교재의 주문 및 발주가 시작되기 전에는 전액 환불이 가능해요. 이미 상품이 출고된 경우에는 상품 회수 및 검수 절차를 거쳐 환불이 진행돼요.",
  ],
  [
    "상품을 수령한 후에도 환불이 가능한가요?",
    "상품 수령일로부터 7일 이내에 단순 변심에 따른 환불을 신청할 수 있어요.",
    "미개봉 상태에서 패키지의 모든 구성품과 증정품을 함께 반송하는 것을 기본으로 하며, 교재에 필기하거나 구성품을 사용·훼손한 경우에는 환불이 제한될 수 있어요.",
    "상품 하자, 오배송, 파본 등은 개봉 여부와 관계없이 별도로 교환 및 환불 절차를 안내해 드려요.",
  ],
  [
    "일부 과목이나 구성품만 환불할 수 있나요?",
    "아니요. 일성월심은 학습지, 단어장, 학습 굿즈 등이 하나로 구성된 패키지 상품으로, 단순 변심에 따른 개별 교재 및 구성품의 부분 환불은 지원하지 않아요.",
    "증정품과 굿즈에 대한 개별 환불이나 현금 환불도 지원하지 않아요.",
  ],
  [
    "앱에서 학습지 PDF를 열람한 후에도 환불이 가능한가요?",
    "디지털 학습지는 복제가 가능한 콘텐츠로, PDF 열람 또는 다운로드를 시작한 이후에는 관련 법령에 따라 환불이 제한될 수 있어요.",
    "단, 파일이 정상적으로 열리지 않거나 페이지가 누락된 경우에는 확인 후 정상 파일로 교체하거나 환불 절차를 안내해 드려요.",
  ],
  [
    "단순 변심으로 반품할 경우 배송비가 발생하나요?",
    "단순 변심으로 인한 반품 시 박스당 왕복 배송비 8,000원이 환불 금액에서 차감돼요. 제주 및 도서산간 지역은 추가 배송비가 발생할 수 있어요.",
    "상품 하자, 오배송, 파본 등 수북의 책임으로 인한 교환 및 반품은 수북에서 배송비를 부담해요.",
  ],
  [
    "환불 금액은 언제 확인할 수 있나요?",
    "환불 신청 후 택배사가 통상 3~4일 이내에 방문하여 상품을 회수해요.",
    "회수된 상품의 개봉·훼손 여부와 구성품 반송 여부를 확인한 후, 상품을 반환받은 날부터 영업일 기준 3일 이내에 환불을 처리해 드려요. 실제 환불 금액이 반영되는 시점은 카드사 및 결제 수단에 따라 달라질 수 있어요.",
  ],
];

export default function IlseongRefundPage() {
  usePageMeta({
    title: "일성월심 환불정책",
    description: "일성월심 수능 스타트 SET의 주문 취소, 교환 및 환불 안내",
    noindex: true,
  });

  return (
    <PublicPageFrame>
      <div className="public-policy-page">
        <div className="public-policy-route">
          <ContentContainer className="public-policy-shell">
            <Link
              className="mb-4 inline-flex min-h-11 items-center gap-1 text-sm font-bold text-public-primary hover:underline"
              to="/ilseong-wolsim"
            >
              <ChevronLeftIcon size={18} /> 일성월심으로 돌아가기
            </Link>
            <article className="public-policy-document break-keep">
              <p className="mb-2 text-sm font-bold text-public-primary">2028 수능 스타트 SET</p>
              <h1 className="font-bold tracking-tight">일성월심 환불정책</h1>
              <div className="public-policy-section-list">
                {refundSections.map(([title, ...paragraphs]) => (
                  <section className="public-policy-section" key={title}>
                    <h2 className="text-balance font-bold">{title}</h2>
                    {paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                  </section>
                ))}
              </div>
              <a
                className="mt-8 inline-flex min-h-11 items-center justify-center rounded-lg bg-public-primary px-5 text-sm font-bold text-white"
                href={KAKAO_CHANNEL_URL}
                rel="noopener noreferrer"
                target="_blank"
              >
                카카오톡으로 문의하기
              </a>
            </article>
          </ContentContainer>
        </div>
        <IlseongFooter />
      </div>
    </PublicPageFrame>
  );
}
