import { useRef } from "react";
import { useNavigate } from "react-router-dom";
import PublicFooter from "../components/PublicFooter";
import PublicSiteHeader from "../components/PublicSiteHeader";
import PublicPageFrame from "../components/PublicPageFrame";
import MemberRecommendations from "../components/home/MemberRecommendations";
import ThemeQuickLinks from "../components/home/ThemeQuickLinks";
import B2bCTA from "../components/home/B2bCTA";
import AutomaticHeroBanner from "../components/home/AutomaticHeroBanner";
import useAutomaticBookBanners from "../lib/useAutomaticBookBanners";
import { homeHeroSlides, showsIlseongShortcut } from "../lib/ilseongHome";
import { isSalePeriod } from "../lib/ilseongOrder";
import { useIlseongOffer } from "../lib/useIlseongOffer";
import ilseongEvent from "../assets/ilseong-wolsim/home-banner-1.webp";
import ilseongIntro from "../assets/ilseong-wolsim/home-banner-2.webp";
import ilseongSet from "../assets/ilseong-wolsim/home-banner-3.webp";
import HomeStoreGrid from "../components/home/HomeStoreGrid";
import PickupCTA from "../components/home/PickupCTA";
import FortuneCookie from "../components/FortuneCookie";
import PublicPopupBanner from "../components/PublicPopupBanner";
import usePublicMemberGate from "../lib/publicMemberGate";
import { usePublicWishlist } from "../contexts/PublicWishlistContext";
import { trackEvent, trackPickupCtaClick } from "../lib/analytics";
import { usePageMeta } from "../lib/usePageMeta";
import useSitePromotions from "../lib/useSitePromotions";
import { isPromotionUrl } from "@shared-domain/sitePromotions";

const SELL_GUIDE_PATH = "/sell";
const ilseongImages = [ilseongEvent, ilseongIntro, ilseongSet];

function PublicHomePage() {
  // 홈 브랜드 메타는 index.html·prerender-home.js와 동일하게 유지.
  usePageMeta({ canonicalPath: "/" });
  const navigate = useNavigate();
  const { promotions, isLoading: promotionsLoading } = useSitePromotions();
  const { slides: automaticSlides, isLoading: automaticSlidesLoading } = useAutomaticBookBanners();
  const manualSlides = promotions.filter((row) => row.placement === "home_hero").map((row) => ({
    id: row.id, imageDesktop: row.image_url,
    imageMobile: isPromotionUrl(row.mobile_image_url) ? row.mobile_image_url : null,
    imageAlt: row.alt_text, href: isPromotionUrl(row.link_url) ? row.link_url : null,
  }));
  // 일성월심 배너는 가격과 행사 기간이 그림에 들어 있어, 실제로 팔고 있는 행사 기간에만 보인다.
  const { offer: ilseongOffer, isLoading: ilseongLoading } = useIlseongOffer();
  const showIlseong = ilseongOffer?.state === "on_sale" && isSalePeriod();
  const heroSlides = homeHeroSlides([...automaticSlides, ...manualSlides], showIlseong ? ilseongImages : []);
  const { requireMember, memberGateDialog } = usePublicMemberGate();
  const { favoriteIds, toggleFavorite } = usePublicWishlist();
  // 배너(대치동 현강/교재 보러가기) 클릭 시 스크롤 도착 지점 — 배너 바로 아래 상품 구역.
  const productsRef = useRef(null);

  // GA4 cart_open은 헤더(handleCartClick)가 단일 지점에서 발화한다 — 여기서 중복 발화 금지.
  const handleGoToCart = () => {
    if (!requireMember("cart", "/cart")) {
      return;
    }

    navigate("/cart");
  };

  const handlePickupRequest = (ctaSource) => {
    // 공개 안내 진입 의도. 실제 신청은 안내 페이지 CTA에서 별도로 계측한다.
    trackPickupCtaClick(ctaSource);
    navigate(SELL_GUIDE_PATH);
  };

  const handleHeroAction = (slide) => {
    if (slide.href === "/sell") {
      handlePickupRequest("hero_banner");
      return;
    }

    if (slide.href === "/#products") {
      // 같은 홈 화면이므로 URL 이동 없이 배너 바로 아래 상품 구역으로 부드럽게 스크롤.
      // (기존 navigate('/?q=', scrollToStorefront) 방식은 홈에서 클릭 시 스크롤이 안 걸리는
      //  케이스가 있어, 같은 페이지 앵커로 직접 스크롤한다. 모바일/데스크탑 공통 동작.)
      // GA4 — 배너발 "교재 보러가기"는 페이지 이동이 없어 select_promotion 외 도달을 따로 남긴다.
      trackEvent("home_scroll_to_products", { promotionId: slide.id });
      productsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    if (isPromotionUrl(slide.href)) {
      if (slide.href.startsWith("/")) navigate(slide.href);
      else window.location.assign(slide.href);
    }
  };

  const handleToggleFavorite = async (productId) => {
    if (!requireMember("favorite")) {
      return;
    }

    // 찜 계측(add_to_wishlist)은 PublicWishlistContext가 단일 지점에서 발화 — 표면만 알려준다.
    await toggleFavorite(productId, { uiSurface: "home_card" });
  };

  const pageContent = (
    <div className="public-home-route">
      <PublicSiteHeader onCartClick={handleGoToCart} />

      {/* 화면에 소개 영역을 추가하지 않고 스크린리더용 페이지 제목만 유지한다. */}
      <h1 className="public-visually-hidden">수북 SUBOOK, 수능 교재 구매·위탁판매</h1>
      <AutomaticHeroBanner onSlideAction={handleHeroAction} slides={heroSlides} isLoading={promotionsLoading || automaticSlidesLoading || ilseongLoading} />
      {/* 배너 클릭 스크롤 도착 지점. sticky 헤더에 가리지 않도록 scroll-margin-top 확보. */}
      <div id="products" aria-hidden="true" ref={productsRef} style={{ scrollMarginTop: "80px" }} />
      <ThemeQuickLinks showIlseong={showsIlseongShortcut(ilseongOffer)} />
      <MemberRecommendations
        favoriteIds={favoriteIds}
        onToggleFavorite={handleToggleFavorite}
      />
      <HomeStoreGrid favoriteIds={favoriteIds} ilseongProductId={ilseongOffer?.productId} onToggleFavorite={handleToggleFavorite} />
      <PickupCTA onRequestPickup={() => handlePickupRequest("home_bottom_cta")} />
      <B2bCTA />

      <PublicFooter />
      {memberGateDialog}
      <FortuneCookie />
      <PublicPopupBanner popups={promotions.filter((row) => row.placement === "home_popup")} />
    </div>
  );

  return <PublicPageFrame>{pageContent}</PublicPageFrame>;
}

export default PublicHomePage;
