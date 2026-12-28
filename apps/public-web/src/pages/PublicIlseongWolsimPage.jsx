import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigationType } from "react-router-dom";
import brandLogoImage from "../assets/brand/logo-horizontal.png";
import achieveCharacter from "../assets/ilseong-wolsim/achieve.svg";
import dayCharacter from "../assets/ilseong-wolsim/day.svg";
import depthCharacter from "../assets/ilseong-wolsim/depth.svg";
import monthCharacter from "../assets/ilseong-wolsim/month.svg";
import reviewSales from "../assets/ilseong-wolsim/review-sales.png";
import storyDiary from "../assets/ilseong-wolsim/gallery/2508.webp";
import unboxingCover from "../assets/ilseong-wolsim/unboxing-cover.jpg";
import unboxingLoop from "../assets/ilseong-wolsim/unboxing-loop.webp";
import unboxingVideo from "../assets/ilseong-wolsim/unboxing.mp4";
import { ReviewStars } from "../components/ProductReviewsSection";
import PublicPageFrame from "../components/PublicPageFrame";
import { ChevronRightIcon, CloseIcon, PlusIcon } from "../components/icons";
import { setOriginalPrice, setPrice, won } from "../lib/ilseongOrder";
import { ILSEONG_PAGE_META } from "../lib/ilseongPageMeta";
import { useIlseongOffer } from "../lib/useIlseongOffer";
import { useEntranceRef } from "./ilseong-wolsim/useEntranceRef";
import { useScrollMotion } from "./ilseong-wolsim/useScrollMotion";
import { usePageMeta } from "../lib/usePageMeta";
import { trackIlseongPackageView, trackIlseongViewItem } from "../lib/analytics";
import "./PublicIlseongWolsimPage.css";
import DetailDialog from "./ilseong-wolsim/DetailDialog";
import IlseongFooter from "./ilseong-wolsim/IlseongFooter";
import LoopVideo from "./ilseong-wolsim/LoopVideo";
import OrderSection, { DiscountBadge, offerClosedLabel, SalePeriod } from "./ilseong-wolsim/OrderSection";
import PackageHero from "./ilseong-wolsim/PackageHero";
import { handleInPageLink, useSectionViews } from "./ilseong-wolsim/pageTracking";
import PhotoFrame from "./ilseong-wolsim/PhotoFrame";
import ProductSections from "./ilseong-wolsim/ProductSections";
import PurchaseReviews from "./ilseong-wolsim/PurchaseReviews";
import { KakaoContact, Questions } from "./ilseong-wolsim/QuestionsAndContact";
import Recommendations from "./ilseong-wolsim/Recommendations";
import { featuredReviews, purchaseReviews } from "./ilseong-wolsim/reviewData";
import SectionTitle from "./ilseong-wolsim/SectionTitle";
import { Authors, Research, Routine } from "./ilseong-wolsim/StudySections";

const menuItems = [
  ["reviews", "구매 후기"],
  ["faq", "FAQ"],
  ["order", "구매하기"],
];

const sectionLinks = [
  ["overview", "학습지 소개"],
  ["authors", "집필진 소개"],
  ["routine", "커리큘럼"],
  ["goods", "한정 굿즈"],
];

function IlseongHeader() {
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const headerRef = useRef(null);
  const toggleRef = useRef(null);

  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1024px)");
    let lastY = window.scrollY;
    const onScroll = () => {
      // 다른 페이지로 나가는 순간의 스크롤은 헤더가 이미 사라진 뒤에 올 수 있다.
      if (!headerRef.current) return;
      const headerHeight = headerRef.current.offsetHeight;
      // 모바일에서 화면 끝의 탄성 스크롤과 작은 손떨림은 방향 전환에서 제외한다.
      const maxY = document.documentElement.scrollHeight - window.innerHeight;
      const y = Math.max(0, Math.min(window.scrollY, maxY));
      if (y > headerHeight && Math.abs(y - lastY) < 6) return;
      setHidden(y > headerHeight && y > lastY);
      lastY = y;
    };

    function syncLayout() {
      lastY = window.scrollY;
      setHidden(false);
      if (wide.matches) setOpen(false);
      window.removeEventListener("scroll", onScroll);
      if (!wide.matches && !open) window.addEventListener("scroll", onScroll, { passive: true });
    }
    syncLayout();
    wide.addEventListener("change", syncLayout);
    return () => {
      wide.removeEventListener("change", syncLayout);
      window.removeEventListener("scroll", onScroll);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event) => {
      if (!headerRef.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return (
    <header
      className="ilseong-header"
      data-hidden={hidden && !open}
      onFocus={() => setHidden(false)}
      ref={headerRef}
    >
      <a aria-label="수북 맨 위로" className="public-brand h-11" data-surface="header_logo" href="#top" onClick={() => setOpen(false)}>
        <img alt="수북 SUBOOK" className="public-brand__logo" src={brandLogoImage} />
      </a>
      <a className="ilseong-header__quick-buy" data-surface="header_quick_buy" href="#order" onClick={() => setOpen(false)}>구매하기</a>
      <button
        aria-controls="ilseong-menu"
        aria-expanded={open}
        aria-label={open ? "메뉴 닫기" : "메뉴 열기"}
        className="grid size-11 place-items-center"
        onClick={() => setOpen((value) => !value)}
        ref={toggleRef}
        type="button"
      >
        {open ? <CloseIcon size={28} /> : <span aria-hidden="true" className="ilseong-header__bars" />}
      </button>
      <nav aria-label="상세페이지 메뉴" className="ilseong-header__menu" data-open={open} id="ilseong-menu">
        {menuItems.map(([id, title]) => (
          <a data-surface="header_menu" href={`#${id}`} key={id} onClick={() => setOpen(false)}>{title}</a>
        ))}
      </nav>
    </header>
  );
}

function alignSectionLink(event) {
  // 아래로 이동할 때 접히는 모바일 헤더의 높이만 이번 앵커 이동에서 뺀다.
  if (window.matchMedia("(min-width: 1024px)").matches) return;
  const target = document.getElementById(event.currentTarget.hash.slice(1));
  if (target.getBoundingClientRect().top <= parseFloat(getComputedStyle(target).scrollMarginTop)) return;
  target.style.setProperty("--sticky-height", "var(--section-menu-height)");
  window.requestAnimationFrame(() => target.style.removeProperty("--sticky-height"));
}

function SectionMenu() {
  const [active, setActive] = useState(sectionLinks[0][0]);

  useEffect(() => {
    // 추천 섹션부터는 네 메뉴 중 어느 것도 선택하지 않는다.
    const ids = [...sectionLinks.map(([id]) => id), "recommend"];
    const sections = ids.reverse().map((id) => document.getElementById(id));
    let frame = 0;
    function update() {
      frame = 0;
      // 가로로 돌린 휴대폰에서도 고정 메뉴와 이동 여백 아래를 기준으로 삼는다.
      const marker = Math.max(180, window.innerHeight * 0.25);
      const current = sections.find((section) => section.getBoundingClientRect().top <= marker);
      setActive(current?.id ?? sectionLinks[0][0]);
    }
    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return (
    <nav className="ilseong-section-menu" aria-label="일성월심 주요 구간">
      {sectionLinks.map(([id, label]) => (
        <a
          key={id}
          data-surface="section_menu"
          href={`#${id}`}
          aria-current={id === active ? "location" : undefined}
          onClick={alignSectionLink}
        >
          <span>{label}</span>
        </a>
      ))}
    </nav>
  );
}

function SaleTicker() {
  const [paused, setPaused] = useState(false);

  return (
    <div className="ilseong-sale__ticker" data-paused={paused}>
      {Array.from({ length: 6 }, (_, index) => (
        <span className="ilseong-sale__message" key={index} aria-hidden={index > 0}>
          <span aria-hidden="true">★</span> 누적 판매액 1억 돌파
          <span aria-hidden="true">★</span> 2027 얼리버드 할인
        </span>
      ))}
      <button
        className="ilseong-reviews__toggle"
        type="button"
        aria-label={paused ? "할인 안내 자동 이동 재개" : "할인 안내 자동 이동 일시 정지"}
        onClick={() => setPaused((value) => !value)}
      />
    </div>
  );
}

function MentoringCoupon() {
  const couponRef = useEntranceRef();

  return (
    <p className="ilseong-coupon" ref={couponRef}>
      <span className="ilseong-coupon__ticket">
        <span className="ilseong-coupon__copy">
          <span>연세대 선배와의</span>
          <span className="ilseong-coupon__offer">1:1 멘토링 제공</span>
          <span className="ilseong-coupon__detail">겨울방학 시간표부터 맞춤 진로 상담까지</span>
        </span>
        <span className="ilseong-coupon__limit">
          <span>선착순</span>
          100명
        </span>
      </span>
    </p>
  );
}

const parentShortId = "JaLGCjEA9SU";

function ParentInterview() {
  const [open, setOpen] = useState(false);
  const [cover, setCover] = useState(`https://i.ytimg.com/vi/${parentShortId}/maxresdefault.jpg`);

  return (
    <>
      <button
        aria-haspopup="dialog"
        aria-label="일성월심 학부모 인터뷰 재생"
        className="ilseong-story__interview"
        onClick={() => setOpen(true)}
        type="button"
      >
        <PhotoFrame className="ilseong-story__photo">
          <img alt="" loading="lazy" src={cover} onError={() => setCover(storyDiary)} />
        </PhotoFrame>
        <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
          <path d="M6 20.1957V3.80421C6 3.01878 6.86395 2.53993 7.53 2.95621L20.6432 11.152C21.2699 11.5436 21.2699 12.4563 20.6432 12.848L7.53 21.0437C6.86395 21.46 6 20.9812 6 20.1957Z" />
        </svg>
        <span className="ilseong-story__caption">학부모 인터뷰</span>
      </button>
      {open && (
        <DetailDialog
          name="ilseong_parent_interview"
          contentId={parentShortId}
          surface="ilseong_story"
          title="일성월심 학부모 인터뷰"
          onClose={() => setOpen(false)}
        >
          <iframe
            allow="autoplay; encrypted-media; picture-in-picture; web-share"
            allowFullScreen
            className="ilseong-story__player"
            referrerPolicy="strict-origin-when-cross-origin"
            src={`https://www.youtube-nocookie.com/embed/${parentShortId}?autoplay=1&playsinline=1&rel=0`}
            title="일성월심 학부모 인터뷰"
          />
          <a
            className="ilseong-story__youtube"
            href={`https://www.youtube.com/shorts/${parentShortId}`}
            rel="noopener noreferrer"
            target="_blank"
          >
            YouTube에서 보기 <ChevronRightIcon />
          </a>
        </DetailDialog>
      )}
    </>
  );
}

function SuccessStory() {
  const titleRef = useEntranceRef();
  const copyRef = useEntranceRef();

  return (
    <section aria-labelledby="story-title" className="ilseong-section ilseong-story" id="story">
      <SectionTitle id="story-title" label="일성월심과 함께한 성공 이야기">
        <span className="ilseong-story__title" ref={titleRef}>
          <span>6등급에서</span>{" "}
          <span><em>연세대 합격</em>까지</span>
        </span>
      </SectionTitle>
      <blockquote className="ilseong-story__copy" ref={copyRef}>
        <p className="ilseong-story__promise">
          <span>‘오늘도 책상에 앉아</span>{" "}
          <span>한 과목씩 20분만 해 보자.’</span>
        </p>
        <p>
          하루치 공부를 마치고 스티커를 붙일 때마다 나와 한 약속을 지켰다는 게 눈에 보였어요.
        </p>
        <p>
          <strong data-read="">
            <span className="ilseong-ink">그 작은 약속을 지키면서 저를 믿게 됐고,</span>{" "}
            <span className="ilseong-ink">모의고사 성적도 조금씩 오르기 시작했어요.</span>
          </strong>
        </p>
      </blockquote>
      <ParentInterview />
    </section>
  );
}

function LimitedSale() {
  return (
    <section aria-labelledby="sale-title" className="ilseong-section ilseong-sale" id="sale">
      <h2 id="sale-title">누적 판매액 <span>1억 돌파</span> 기념 EVENT</h2>
      <div className="ilseong-sale__benefits">
        <MentoringCoupon />
        <PlusIcon className="ilseong-sale__plus" strokeLinecap="butt" strokeWidth={2.4} />
        <div className="ilseong-sale__offer">
          <DiscountBadge />
          <SalePeriod />
          <p className="ilseong-sale__price">
            <s><span className="public-visually-hidden">정가 </span>{won(setOriginalPrice)}</s>
            <strong><span className="public-visually-hidden">할인가 </span>{won(setPrice)}</strong>
          </p>
          <svg aria-hidden="true" className="ilseong-sale__milestone" viewBox="95 57 500 388">
            <defs>
              {/* 원본의 금색 글자와 받침만 카드 위에 겹친다. */}
              <clipPath id="sale-trophy">
                <path d="M97 443V434L103 429 119 382Q120 379 124 379H150L158 348Q159 343 171 342L174 300Q174 297 195 297Q205 297 206 288L210 200 200 205 178 186 181 145Q208 126 231 99L270 87 298 111 297 139 292 206 289 290 317 303 315 338 437 336 429 332 430 299 333 307 309 288 311 245 328 242 315 228Q281 198 290 159Q303 109 354 91Q401 76 431 125L441 122 442 72 488 59 519 103 520 240 512 242 513 335Q527 337 528 342L539 378 564 379Q569 379 570 384L588 429 593 434V444Z" />
              </clipPath>
            </defs>
            <image href={reviewSales} width="700" height="450" clipPath="url(#sale-trophy)" />
          </svg>
        </div>
      </div>
    </section>
  );
}

function LearningReviews() {
  const trackRef = useEntranceRef();
  const [paused, setPaused] = useState(false);

  const cards = featuredReviews.map(({ id, alias, rating, photo, title, body }) => (
    <li className="ilseong-review" key={id}>
      {photo && <img alt={photo.alt} className="ilseong-review__photo" loading="lazy" src={photo.src} />}
      <div className="ilseong-review__meta">
        {alias}
        {rating >= 1 && rating <= 5 && <ReviewStars rating={rating} size={16} />}
      </div>
      <strong>{title}</strong>
      <p>{body}</p>
    </li>
  ));

  return (
    <section aria-labelledby="highlights-title" className="ilseong-section ilseong-reviews" id="highlights">
      <SectionTitle id="highlights-title" label="일성월심 학습 후기">
        <span className="ilseong-reviews__title">이미 많은 사람들이 검증했어요</span>
      </SectionTitle>
      <p className="ilseong-reviews__rating">
        <span>4.9+</span>
        <span aria-hidden="true" className="ilseong-reviews__stars" />
        <span>리뷰 {purchaseReviews.length}개</span>
      </p>
      <div className="ilseong-reviews__window" data-paused={paused} ref={trackRef}>
        <div className="ilseong-reviews__track">
          <ul>{cards}</ul>
          <ul aria-hidden="true">{cards}</ul>
        </div>
        <button
          aria-label={paused ? "학습 후기 자동 이동 재개" : "학습 후기 자동 이동 일시 정지"}
          className="ilseong-reviews__toggle"
          onClick={() => setPaused((value) => !value)}
          type="button"
        />
      </div>
      <a className="ilseong-reviews__all" data-surface="highlights" href="#reviews" onClick={alignSectionLink}>
        후기 전체 보기 <ChevronRightIcon />
      </a>
    </section>
  );
}

function galleryPhoto(id, alt) {
  return {
    src: new URL(`../assets/ilseong-wolsim/gallery/${id}.webp`, import.meta.url).href,
    alt,
    width: 960,
    height: 540,
  };
}

const galleryPhotos = [
  galleryPhoto(2440, "전과목 학습지와 영어 단어장, 다이어리, 스티커판, 고전문학 브로마이드"),
  galleryPhoto(2210, "상자에 담긴 국어·수학 학습지와 영어 단어장, 메모지, 타이머"),
  galleryPhoto(2567, "다이어리와 노트, 캐릭터 메모지"),
  galleryPhoto(2525, "국어·수학 학습지와 다이어리, 빨간 색연필, 타이머"),
  galleryPhoto(2160, "상자에 담긴 스티커판과 색연필, 메모지 3종, 타이머"),
];

function PhotoRail() {
  const ref = useEntranceRef();
  const [paused, setPaused] = useState(false);
  const photos = galleryPhotos.map((photo) => (
    <PhotoFrame key={photo.src}>
      <img {...photo} loading="lazy" />
    </PhotoFrame>
  ));

  return (
    <section className="ilseong-gallery" aria-label="일성월심 세트 구성 사진" ref={ref} data-paused={paused}>
      <div className="ilseong-gallery__track" style={{ "--photo-count": galleryPhotos.length }}>
        <div>{photos}</div>
        <div aria-hidden="true">{photos}</div>
      </div>
      <button
        className="ilseong-reviews__toggle"
        type="button"
        aria-label={paused ? "세트 구성 사진 자동 이동 재개" : "세트 구성 사진 자동 이동 일시 정지"}
        onClick={() => setPaused(!paused)}
      />
    </section>
  );
}

const nameMeanings = [
  [dayCharacter, "日", "날", "일", "하루하루"],
  [achieveCharacter, "成", "이룰", "성", "성취하고"],
  [monthCharacter, "月", "달", "월", "달이 지나며"],
  [depthCharacter, "深", "깊을", "심", "깊어지다"],
];

function PackageOverview() {
  return (
    <section aria-labelledby="overview-title" className="ilseong-section ilseong-overview" id="overview">
      <p className="ilseong-overview__question">
        매번 첫 단원만 풀고 덮는다면?
        <span className="ilseong-overview__no" role="img" aria-label="No!" />
      </p>
      <div className="ilseong-overview__promise" data-read="">
        <p>국어·수학·탐구·영어 <mark className="ilseong-ink">수능 전범위 개념</mark>부터</p>
        <p>매일 책상에 앉는 <mark className="ilseong-ink">습관 형성</mark>까지</p>
      </div>
      <p className="ilseong-overview__duration">
        <mark><span>2</span><span>0</span><span>분</span></mark>, 단 <mark><span>8</span><span>주</span></mark>만에
      </p>
      <SectionTitle id="overview-title">한 상자로 완성하다</SectionTitle>
      <p className="ilseong-overview__package" data-rise="">
        <span>2028</span>{" "}
        수능 스타트 SET
      </p>
      <NameMeaning />
      <LoopVideo
        className="ilseong-meaning__unboxing"
        label="일성월심 언박싱"
        src={unboxingVideo}
        poster={unboxingCover}
        fallback={unboxingLoop}
      />
    </section>
  );
}

function NameMeaning() {
  return (
    <section aria-labelledby="meaning-title" className="ilseong-meaning" id="meaning">
      <dl data-rise="">
        {nameMeanings.map(([src, character, gloss, reading, meaning]) => (
          <div key={character}>
            <dt>
              <span role="img" aria-label={character} style={{ maskImage: `url("${src}")` }} />
              {gloss} <strong>{reading}</strong>
            </dt>
            <dd>{meaning}</dd>
          </div>
        ))}
      </dl>
      <h2 id="meaning-title" data-rise="">
        하루의 성취가 쌓여, 깊은 결실이 되도록<br />
        고등학생을 위한 8주 학습지
      </h2>
    </section>
  );
}

function SetContents() {
  return (
    <section aria-labelledby="set-title" className="ilseong-section ilseong-set" id="set">
      <SectionTitle id="set-title">일성월심 SET <span className="ilseong-heading__accent">구성</span></SectionTitle>
      <PhotoRail />
      <ul aria-label="세트 구성품" className="ilseong-set__items">
        <li>전과목 8주<strong>32권</strong></li>
        <li>학습 굿즈<strong>10종</strong></li>
        <li>영어 VOCA<strong>1,200단어</strong></li>
        <li>학습 관리<strong>앱 · PDF</strong></li>
      </ul>
      <ul className="ilseong-set__benefits">
        <li><span>8주로 완성하는 <mark>수능 전 과목·전 범위</mark> 총정리</span></li>
        <li><span>매일 <mark>과목별 20분</mark>, 꾸준히 책상에 앉는 습관 만들기</span></li>
        <li><span><mark>2028 개정 수능</mark> 반영 및 변형 문항 수록</span></li>
        <li><span>뽀모도로 타이머, 다이어리 등 <mark>학습 굿즈 10종</mark> 증정</span></li>
        <li><span>일성월심 자체 학습 앱으로 <mark>PDF 필기</mark> 가능</span></li>
      </ul>
    </section>
  );
}

function PurchaseBar({ offer }) {
  const [offerVisible, setOfferVisible] = useState(false);
  const closedLabel = offerClosedLabel(offer);

  useEffect(() => {
    // 구매 영역의 구매 버튼이 보이는 동안에는 같은 일을 하는 하단 바를 비켜 준다.
    const action = document.querySelector("#order .ilseong-order__offer > .ilseong-action");
    if (!action || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(([entry]) => setOfferVisible(entry.isIntersecting));
    observer.observe(action);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="ilseong-buy-space" onClick={handleInPageLink}>
      <aside aria-label="일성월심 구매 및 문의" className="ilseong-buy" data-offer-visible={offerVisible}>
        <div className="ilseong-buy__copy">
          <strong className="ilseong-buy__title">2028 수능 스타트 SET ‘일성월심’</strong>
          <strong className="ilseong-buy__sale">
            {closedLabel ?? <><span aria-hidden="true">🔥</span> 한정 할인 판매 중 <span aria-hidden="true">🔥</span></>}
          </strong>
        </div>
        <a className="ilseong-buy__button" data-surface="sticky_bar" href="#order">구매하기</a>
        <KakaoContact />
      </aside>
    </div>
  );
}

// 주문서 등으로 나갈 때 보던 위치. 뒤로 가기로 돌아오면 이어서 보여 준다
let leftAt = null;

export default function PublicIlseongWolsimPage() {
  const pageRef = useScrollMotion();
  const { offer, isLoading } = useIlseongOffer();
  const isReturning = useNavigationType() === "POP";
  usePageMeta(ILSEONG_PAGE_META);

  // 광고가 이 페이지로 들어오므로 상품 상세 조회로 집계한다(페이지 진입 1회).
  useEffect(() => {
    trackIlseongPackageView(setPrice);
  }, []);
  // GA4 조회에는 상품 id가 필요해 판매 정보를 읽은 뒤 한 번 보낸다.
  const viewSent = useRef(false);
  useEffect(() => {
    if (isLoading || viewSent.current) return;
    viewSent.current = true;
    trackIlseongViewItem({ productId: offer?.productId, title: offer?.title, price: offer?.base?.price ?? setPrice });
  }, [isLoading, offer]);
  useSectionViews(pageRef);

  useLayoutEffect(() => {
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    const id = window.location.hash.slice(1);
    if (isReturning && leftAt !== null) window.scrollTo({ top: leftAt, behavior: "instant" });
    else if (id) document.getElementById(id)?.scrollIntoView({ block: "start", behavior: "instant" });
    else window.scrollTo({ top: 0, behavior: "instant" });
    return () => {
      leftAt = window.scrollY;
      window.history.scrollRestoration = previous;
    };
    // 페이지에 들어올 때 한 번만 맞춘다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <PublicPageFrame>
      <div className="ilseong-page" id="top" onClick={handleInPageLink} ref={pageRef}>
        <IlseongHeader />
        <PackageHero />
        <SectionMenu />
        <SaleTicker />
        <LimitedSale />
        <LearningReviews />
        <PackageOverview />
        <SetContents />
        <Authors />
        <SuccessStory />
        <Routine />
        <Research />
        <ProductSections />
        <Recommendations />
        <OrderSection offer={offer} />
        <PurchaseReviews />
        <Questions />
      </div>
      <IlseongFooter />
      <PurchaseBar offer={offer} />
    </PublicPageFrame>
  );
}
