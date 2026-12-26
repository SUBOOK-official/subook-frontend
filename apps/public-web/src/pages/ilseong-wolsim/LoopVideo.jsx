import { useEffect, useRef, useState } from "react";

export default function LoopVideo({ label, src, poster, fallback, className = "" }) {
  const videoRef = useRef(null);
  const [paused, setPaused] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [hasFrame, setHasFrame] = useState(false);
  const [useWebp, setUseWebp] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (paused) {
      video.pause();
      return;
    }
    const play = () => video.play().catch((error) => {
      // 화면 밖으로 나가 일시 정지된 경우를 제외하고, 재생이 막히면 같은 장면의 움짤로 전환한다.
      if (error.name !== "AbortError") setUseWebp(true);
    });
    if (typeof IntersectionObserver === "undefined") {
      play();
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) play();
      else video.pause();
    });
    observer.observe(video);
    return () => observer.disconnect();
  }, [paused, useWebp]);

  return (
    <button
      aria-label={`${label} ${paused ? "재생" : "일시 정지"}`}
      className={`ilseong-loop ${className}`}
      style={{ backgroundImage: `url("${poster}")` }}
      onClick={() => setPaused((value) => !value)}
      type="button"
    >
      {useWebp ? (
        !paused && <img alt="" src={fallback} loading="lazy" />
      ) : (
        <video
          aria-hidden="true"
          loop
          muted
          playsInline
          onError={() => setUseWebp(true)}
          onPlaying={() => setHasFrame(true)}
          preload="none"
          ref={videoRef}
          src={src}
          style={{ opacity: hasFrame ? 1 : 0 }}
        />
      )}
      {paused && <span aria-hidden="true" className="ilseong-loop__play" />}
    </button>
  );
}
