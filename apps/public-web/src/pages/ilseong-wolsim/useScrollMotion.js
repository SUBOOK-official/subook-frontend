import { useEffect, useRef } from "react";
import "./scrollMotion.css";

const clamp = (n) => Math.max(0, Math.min(1, n));
const highlightDistance = 140;

export function useScrollMotion() {
  const root = useRef(null);

  useEffect(() => {
    if (!window.IntersectionObserver) return;
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const targets = root.current.querySelectorAll("[data-rise], [data-read]");
    const visible = new Map();
    let frame = 0;

    function update() {
      frame = 0;
      const vh = window.innerHeight;
      // 화면 안에 들어온 문단의 위치를 먼저 읽고, 한 프레임에 한 번만 스타일을 갱신한다.
      const positions = Array.from(visible, ([node, count]) => ({ node, count, rect: node.getBoundingClientRect() }));
      for (const { node, count, rect } of positions) {
        if (!count) {
          const progress = clamp((vh * 0.84 - rect.top) / (vh * 0.34));
          node.style.setProperty("--iw-rise", progress.toFixed(3));
          continue;
        }
        // 각 문구는 140px에 걸쳐 채우고, 긴 목록은 마지막 줄이 화면을 벗어나기 전에 시작하도록 간격만 줄인다.
        const start = vh * 0.72;
        if (count > 1) {
          const available = start - vh * 0.16 + rect.height - highlightDistance;
          const step = clamp(available / ((count - 1) * highlightDistance));
          node.style.setProperty("--iw-step", step.toFixed(4));
        }
        const progress = Math.min(count, Math.max(0, (start - rect.top) / highlightDistance));
        node.style.setProperty("--iw-read", progress.toFixed(4));
      }
    }

    function schedule() {
      if (!frame && visible.size) frame = window.requestAnimationFrame(update);
    }

    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) {
          visible.delete(target);
          continue;
        }
        const lines = target.querySelectorAll(".ilseong-ink");
        lines.forEach((line, index) => line.style.setProperty("--iw-index", index));
        visible.set(target, lines.length);
      }
      schedule();
    }, { rootMargin: "100px 0px" });

    function stop() {
      observer.disconnect();
      visible.clear();
      window.cancelAnimationFrame(frame);
      frame = 0;
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    }

    function sync() {
      if (!motion.matches) return stop();
      targets.forEach((node) => {
        // 빠르게 내려도 화면에 들어오기 전에 제목의 시작 위치를 잡는다.
        if (node.hasAttribute("data-rise")) node.style.setProperty("--iw-rise", "0");
        observer.observe(node);
      });
      window.addEventListener("scroll", schedule, { passive: true });
      window.addEventListener("resize", schedule);
    }

    sync();
    motion.addEventListener("change", sync);
    return () => {
      stop();
      motion.removeEventListener("change", sync);
    };
  }, []);

  return root;
}
