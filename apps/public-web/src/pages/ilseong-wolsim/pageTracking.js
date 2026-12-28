import { useEffect } from "react";
import { trackEvent, trackSelectContent } from "../../lib/analytics";

const DWELL_MS = 600;

// 구간 노출(detail_section_view). 메뉴를 눌러 지나친 구간까지 세지 않도록,
// 화면 한가운데에 잠시 머문 구간만 페이지 진입당 한 번씩 보낸다.
export function useSectionViews(pageRef) {
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return undefined;
    const sections = [...pageRef.current.querySelectorAll(":scope > section[id]")];
    const timers = new Map();
    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        window.clearTimeout(timers.get(target));
        if (!isIntersecting) continue;
        timers.set(target, window.setTimeout(() => {
          observer.unobserve(target);
          trackEvent("detail_section_view", {
            contentId: `ilseong_${target.id}`,
            stepIndex: sections.indexOf(target) + 1,
          });
        }, DWELL_MS));
      }
    }, { rootMargin: "-49% 0px -50% 0px" });
    sections.forEach((section) => observer.observe(section));
    return () => {
      observer.disconnect();
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [pageRef]);
}

// 페이지 안 이동 링크(#order 등). 주소에 #을 쌓지 않아 뒤로 가기 한 번에 이전 페이지로 나가고,
// 누를 때마다 Meta 방문 기록이 다시 전송되지 않는다.
export function handleInPageLink(event) {
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest?.('a[href^="#"]');
  const id = link?.hash.slice(1);
  const section = id && document.getElementById(id);
  if (!section) return;
  event.preventDefault();
  trackSelectContent("ilseong_nav", id, { uiSurface: `ilseong_${link.dataset.surface ?? "page"}` });

  // 이미 구매 영역을 보고 있으면 제자리라 반응이 없어 보인다. 가격과 구매 버튼까지 내려 준다.
  const { top, bottom } = section.getBoundingClientRect();
  const isWatching = top < window.innerHeight / 2 && bottom > window.innerHeight / 2;
  const offer = id === "order" && isWatching && section.querySelector(".ilseong-order__offer");
  if (offer) offer.scrollIntoView({ block: "center" });
  else section.scrollIntoView({ block: "start" });

  // 키보드로 이동하면 다음 Tab이 옮겨 간 구간에서 이어지게 한다.
  if (!section.hasAttribute("tabindex")) section.tabIndex = -1;
  section.focus({ preventScroll: true });
}
