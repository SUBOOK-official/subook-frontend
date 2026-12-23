import campus from "../../assets/ilseong-wolsim/intro/campus.webp";
import { packagePhoto } from "./packagePhoto";
import "./PackageHero.css";

// 하늘에서 제목 가장자리를 따라 빛나는 순서. 중심 x, y와 지름은 화면 너비 기준이다.
const twinkles = [
  [19, 9, 12], [30, 15, 4], [38, 5, 7], [62, 13, 4], [83, 19, 8],
  [11, 32, 7], [27, 47, 5], [44, 32, 9], [62, 48, 6], [78, 34, 4], [90, 46, 10],
  [13, 57, 6], [37, 74, 4], [56, 79, 8], [72, 73, 5], [85, 94, 11],
];

export default function PackageHero() {
  return (
    <section className="ilseong-hero">
      <img alt="" className="ilseong-hero__campus" fetchpriority="high" width="1290" height="2580" src={campus} />
      <div aria-hidden="true" className="ilseong-hero__sparkles" />
      <div aria-hidden="true" className="ilseong-hero__petals">
        {[15, 78, 38, 93, 8, 62, 24, 84, 47, 11, 72, 30, 88, 52, 5, 67].map((x, i) => (
          <span key={x} style={{ left: x + "%", animationDelay: -i * 0.79 + "s" }} />
        ))}
      </div>
      <h1>
        <span className="ilseong-hero__reading">일성월심</span>
        <span aria-hidden="true" className="ilseong-hero__name" />
      </h1>
      <div className="ilseong-hero__twinkles" aria-hidden="true">
        {twinkles.map(([x, y, size], i) => (
          <span
            key={`${x}-${y}`}
            style={{ left: x + "%", "--y": y + "cqw", width: size + "cqw", animationDelay: i * 95 + "ms" }}
          />
        ))}
      </div>
      <p>과목별 하루 20분, 8주 완성<br />수능 전과목 전범위 완벽 대비 학습지</p>
      <span className="ilseong-hero__badge">
        <span>2028<br />수능대비</span>
      </span>
      <img {...packagePhoto} className="ilseong-hero__package" fetchpriority="high" />
    </section>
  );
}
