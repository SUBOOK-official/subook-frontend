import { useRef } from "react";
import { useInViewOnce } from "../../lib/useInViewOnce";

export function useEntranceRef() {
  const ref = useRef(null);
  // 하단 구매 바 위로 올라온 시점에 한 번만 재생한다.
  useInViewOnce(ref, () => ref.current?.classList.add("is-visible"), {
    rootMargin: "0px 0px -86px 0px",
  });
  return ref;
}
