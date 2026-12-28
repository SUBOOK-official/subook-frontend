import campusAvif from "../../assets/ilseong-wolsim/intro/campus.avif";
import campus from "../../assets/ilseong-wolsim/intro/campus.webp";
import campusTablet from "../../assets/ilseong-wolsim/intro/campus-tablet.webp";
import campusWide from "../../assets/ilseong-wolsim/intro/campus-wide.webp";
import { packagePhoto } from "./packagePhoto";
import "./PackageHero.css";

export default function PackageHero() {
  return (
    <section className="ilseong-hero">
      <picture className="ilseong-hero__campus">
        <source media="(min-width: 900px), (min-width: 500px) and (orientation: landscape)" srcSet={campusWide} />
        <source media="(min-width: 600px)" srcSet={campusTablet} />
        <source type="image/avif" srcSet={campusAvif} />
        <img alt="" fetchpriority="high" width="1290" height="2580" src={campus} />
      </picture>
      <div aria-hidden="true" className="ilseong-hero__sparkles" />
      <div aria-hidden="true" className="ilseong-hero__petals">
        {[15, 78, 38, 93, 8, 62, 24, 84, 47, 11, 72, 30, 88, 52, 5, 67].map((x, i) => (
          <span key={x} style={{ left: x + "%", animationDelay: -i * 0.79 + "s" }} />
        ))}
      </div>
      <div className="ilseong-hero__intro">
        <h1>
          <span className="ilseong-hero__reading">일성월심</span>
          <span aria-hidden="true" className="ilseong-hero__name" />
        </h1>
        <p>
          과목별 하루 20분, <mark>8주 완성</mark><br />
          수능 <mark>전과목·전범위</mark> 완벽 대비 학습지 SET
        </p>
      </div>
      <div className="ilseong-hero__display">
        <span className="ilseong-hero__badge">
          <span>2028<br />수능대비</span>
        </span>
        <img {...packagePhoto} className="ilseong-hero__package" fetchpriority="high" />
      </div>
    </section>
  );
}
