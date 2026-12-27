import { useEffect, useState } from "react";
import { fetchIlseongOffer } from "./ilseongApp";

const STALE_MS = 60_000; // 다시 돌아온 화면은 이보다 오래된 정보만 새로 읽는다
const RETRY_MS = 5_000;
// 첫 조회가 늦어도 이 시간 뒤에는 화면을 먼저 보여 준다
const MAX_WAIT_MS = 3_000;

// 전용 페이지와 홈 배너의 판매 정보. 화면을 열어 둔 채로 오픈 시각이 지나면 스스로 다시 읽어 구매 버튼을 연다.
// 반환: offer = 판매 정보(아직 못 읽었으면 null), isLoading = 첫 결과를 기다리는 중
export function useIlseongOffer() {
  const [offer, setOffer] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let disposed = false;
    let pending = false;
    let loadedAt = 0;
    let timer;
    const waitTimer = window.setTimeout(() => setIsLoading(false), MAX_WAIT_MS);

    const schedule = (delay) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(refresh, delay);
    };

    async function refresh() {
      if (disposed || pending) return;
      // 숨은 탭은 다시 보일 때 읽는다
      if (document.hidden && loadedAt) return;
      pending = true;
      try {
        const next = await fetchIlseongOffer();
        if (disposed) return;
        loadedAt = Date.now();
        setOffer(next);
        // 오픈을 기다리는 화면만 다시 읽는다: 멀었으면 1분마다, 시각이 되면 열릴 때까지 몇 초 간격(한꺼번에 몰리지 않게 조금씩 어긋난다)
        if (next.state === "scheduled" && next.opensAt) {
          const untilOpen = next.opensAt - Date.now() + 1_000;
          schedule(Math.min(STALE_MS, Math.max(RETRY_MS, untilOpen)) + Math.random() * 2_000);
        }
      } catch {
        if (!disposed) schedule(RETRY_MS);
      } finally {
        pending = false;
        if (!disposed) setIsLoading(false);
      }
    }

    const onVisible = () => {
      if (!document.hidden && Date.now() - loadedAt > STALE_MS) void refresh();
    };
    void refresh();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onVisible);
    return () => {
      disposed = true;
      window.clearTimeout(timer);
      window.clearTimeout(waitTimer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onVisible);
    };
  }, []);

  return { offer, isLoading };
}
