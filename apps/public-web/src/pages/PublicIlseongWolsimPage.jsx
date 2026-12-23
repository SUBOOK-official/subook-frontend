import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useBodyScrollLock } from "@shared-domain/useBodyScrollLock";
import brandLogoImage from "../assets/brand/logo-horizontal.png";
import achieveCharacter from "../assets/ilseong-wolsim/achieve.svg";
import dayCharacter from "../assets/ilseong-wolsim/day.svg";
import depthCharacter from "../assets/ilseong-wolsim/depth.svg";
import monthCharacter from "../assets/ilseong-wolsim/month.svg";
import reviewStars from "../assets/ilseong-wolsim/review-stars.svg";
import storyDiary from "../assets/ilseong-wolsim/gallery/2508.webp";
import unboxingCover from "../assets/ilseong-wolsim/unboxing-cover.jpg";
import unboxingLoop from "../assets/ilseong-wolsim/unboxing-loop.webp";
import unboxingVideo from "../assets/ilseong-wolsim/unboxing.mp4";
import PublicFooter from "../components/PublicFooter";
import PublicPageFrame from "../components/PublicPageFrame";
import { ChevronRightIcon, CloseIcon } from "../components/icons";
import { useEntranceRef } from "./ilseong-wolsim/useEntranceRef";
import { useScrollMotion } from "./ilseong-wolsim/useScrollMotion";
import { usePageMeta } from "../lib/usePageMeta";
import "./PublicIlseongWolsimPage.css";
import LoopVideo from "./ilseong-wolsim/LoopVideo";
import OrderSection from "./ilseong-wolsim/OrderSection";
import PackageHero from "./ilseong-wolsim/PackageHero";
import PhotoFrame from "./ilseong-wolsim/PhotoFrame";
import ProductSections from "./ilseong-wolsim/ProductSections";
import PurchaseReviews from "./ilseong-wolsim/PurchaseReviews";
import { KakaoContact, Questions } from "./ilseong-wolsim/QuestionsAndContact";
import Recommendations from "./ilseong-wolsim/Recommendations";
import { reviewExamples } from "./ilseong-wolsim/reviewExamples";
import purchaseReviews from "./ilseong-wolsim/reviewTexts.json";
import SectionTitle, { KeduLine } from "./ilseong-wolsim/SectionTitle";
import StudySections from "./ilseong-wolsim/StudySections";

const menuItems = [
  ["overview", "학습지 소개"],
  ["package", "패키지 구성"],
  ["curriculum", "학습지 미리보기"],
  ["highlights", "학습 후기"],
  ["goods", "학습 굿즈"],
  ["reviews", "구매 후기"],
  ["faq", "FAQ"],
  ["order", "구매하기"],
];

const saleNotice = (
  <><span aria-hidden="true">🔥</span> 한정 할인 판매 중 <span aria-hidden="true">🔥</span></>
);

function IlseongHeader() {
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const headerRef = useRef(null);
  const toggleRef = useRef(null);

  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1024px)");
    let lastY = window.scrollY;
    const onScroll = () => {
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
      <a aria-label="수북 맨 위로" className="public-brand h-11" href="#top" onClick={() => setOpen(false)}>
        <img alt="수북 SUBOOK" className="public-brand__logo" src={brandLogoImage} />
      </a>
      <a className="ilseong-header__quick-buy" href="#order" onClick={() => setOpen(false)}>구매하기</a>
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
          <a href={`#${id}`} key={id} onClick={() => setOpen(false)}>{title}</a>
        ))}
      </nav>
    </header>
  );
}

function MentoringCoupon() {
  const couponRef = useEntranceRef();
  const dialogRef = useRef(null);
  const [open, setOpen] = useState(false);
  useBodyScrollLock(open);

  return (
    <>
      <button
        aria-haspopup="dialog"
        className="ilseong-coupon"
        onClick={() => {
          dialogRef.current.showModal();
          setOpen(true);
        }}
        ref={couponRef}
        type="button"
      >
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
      </button>
      <dialog
        aria-label="연세대 선배와의 1:1 멘토링"
        className="ilseong-dialog"
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        onClose={() => setOpen(false)}
        ref={dialogRef}
      >
        <div className="relative h-[min(360px,60vh)]">
          <button
            aria-label="멘토링 팝업 닫기"
            className="public-sheet__close absolute right-2 top-2"
            onClick={() => dialogRef.current.close()}
            type="button"
          >
            <CloseIcon size={24} />
          </button>
        </div>
      </dialog>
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
        <p>
          공부를 시작할 때마다 거창한 계획을 세웠어요.<br />
          하루만 밀려도 그 주 계획은 통째로 포기했죠.
        </p>
        <p>
          일성월심을 펴면서 딱 하나만 약속했어요.
          <span className="ilseong-story__promise">‘오늘도 책상에 앉아 한 과목씩 20분만 해 보자.’</span>
        </p>
        <p>
          하루치 공부를 마치고 스티커를 붙일 때마다<br />
          나와 한 약속을 지켰다는 게 눈에 보였어요.
        </p>
        <p>
          <strong data-read="">
            <span className="ilseong-ink">그 작은 약속을 지키면서 저를 믿게 됐고,</span><br />
            <span className="ilseong-ink">모의고사 성적도 조금씩 오르기 시작했어요.</span>
          </strong>
        </p>
      </blockquote>
      <PhotoFrame className="ilseong-story__photo">
        <img alt="공부한 날을 기록한 일성월심 다이어리와 스티커판" loading="lazy" src={storyDiary} />
      </PhotoFrame>
    </section>
  );
}

function LearningReviews() {
  const trackRef = useEntranceRef();
  const [paused, setPaused] = useState(false);

  const cards = reviewExamples.filter((review) => review.photo && review.rating === 5).map((review) => (
    <li className="ilseong-review" key={review.title}>
      <img alt="" className="ilseong-review__photo" loading="lazy" src={review.photo} />
      <div className="ilseong-review__meta">
        {review.name} · {review.profile}
        <img alt="별점 5점" className="ilseong-review__stars" height="60" src={reviewStars} width="316" />
      </div>
      <strong>{review.title}</strong>
      <p>{review.body}</p>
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
      <a className="ilseong-reviews__all" href="#reviews">후기 전체 보기 <ChevronRightIcon /></a>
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
  galleryPhoto(2124, "체크무늬 일성월심 패키지 상자"),
  galleryPhoto(2210, "상자를 열면 보이는 국어와 수학 학습지"),
  galleryPhoto(2160, "상자 안에 담긴 포토카드와 떡메모지"),
  galleryPhoto(2175, "학습지 옆에 담긴 뽀모도로 타이머"),
  galleryPhoto(2525, "국어와 수학 학습지, 빨간 색연필"),
  galleryPhoto(2537, "영어 단어장과 통합과학 학습지"),
  galleryPhoto(2597, "스티커판에 과일 스티커를 붙이는 모습"),
  galleryPhoto(2577, "메모지 옆에서 노트에 필기하는 모습"),
  galleryPhoto(2508, "타이머와 과일 스티커가 놓인 다이어리"),
  galleryPhoto(2586, "책상에서 학습지 문제를 푸는 모습"),
  galleryPhoto(2587, "달력 앞에 펼쳐 둔 학습지에 풀이를 적는 모습"),
  galleryPhoto(2567, "다이어리와 노트, 캐릭터 메모지"),
  galleryPhoto(2553, "학습지와 태블릿을 나란히 펼친 책상"),
  galleryPhoto(2497, "캐릭터 메모지와 빨간 색연필, 타이머"),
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
    <section className="ilseong-gallery" aria-label="일성월심 학습 사진" ref={ref} data-paused={paused}>
      <div className="ilseong-gallery__track">
        <div>{photos}</div>
        <div aria-hidden="true">{photos}</div>
      </div>
      <button
        className="ilseong-reviews__toggle"
        type="button"
        aria-label={paused ? "학습 사진 자동 이동 재개" : "학습 사진 자동 이동 일시 정지"}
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
      <SectionTitle id="overview-title">한 상자로 완성하다</SectionTitle>
      <p className="ilseong-overview__package" data-rise="">
        <KeduLine>2028 수능 스타트 패키지</KeduLine>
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
      <SectionTitle id="set-title">일성월심 세트 <span className="ilseong-heading__accent">구성</span></SectionTitle>
      <PhotoRail />
      <ul aria-label="세트 구성품" className="ilseong-set__items">
        <li>4과목 8주<strong>32권</strong></li>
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

function PurchaseBar() {
  return (
    <div className="ilseong-buy-space">
      <aside aria-label="일성월심 구매 및 문의" className="ilseong-buy">
        <div className="ilseong-buy__copy">
          <strong className="ilseong-buy__title">2028 수능 스타트 패키지 ‘일성월심’</strong>
          <strong className="ilseong-buy__sale">{saleNotice}</strong>
        </div>
        <a className="ilseong-buy__button" href="#order">구매하기</a>
        <KakaoContact />
      </aside>
    </div>
  );
}

export default function PublicIlseongWolsimPage() {
  const pageRef = useScrollMotion();
  usePageMeta({
    title: "일성월심 | 2028 수능 스타트 패키지",
    description: "과목별 하루 20분, 겨울방학 8주 완성 수능 학습지 일성월심",
    noindex: true,
  });

  useLayoutEffect(() => {
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView({ block: "start" });
    else window.scrollTo({ top: 0, behavior: "instant" });
    return () => { window.history.scrollRestoration = previous; };
  }, []);

  return (
    <PublicPageFrame>
      <div className="ilseong-page" id="top" ref={pageRef}>
        <IlseongHeader />
        <PackageHero saleNotice={saleNotice} />
        <MentoringCoupon />
        <SuccessStory />
        <LearningReviews />
        <PackageOverview />
        <SetContents />
        <StudySections />
        <ProductSections />
        <Recommendations />
        <OrderSection />
        <PurchaseReviews />
        <Questions />
      </div>
      <PublicFooter />
      <PurchaseBar />
    </PublicPageFrame>
  );
}
