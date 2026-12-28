import { useEffect, useRef, useState } from "react";
import authorsFabric from "../../assets/ilseong-wolsim/authors-slate.png";
import focus from "../../assets/ilseong-wolsim/focus.svg";
import writingPhoto from "../../assets/ilseong-wolsim/gallery/2577.webp";
import relax from "../../assets/ilseong-wolsim/relax.svg";
import stretch from "../../assets/ilseong-wolsim/stretch.svg";
import studyDesk from "../../assets/ilseong-wolsim/gallery/2586.webp";
import { SearchIcon } from "../../components/icons";
import DetailDialog from "./DetailDialog";
import PhotoFrame from "./PhotoFrame";
import SectionTitle, { KeduLine } from "./SectionTitle";
import { studies } from "./studies";
import { useEntranceRef } from "./useEntranceRef";
import "./StudySections.css";

const steps = [
  {
    title: "20분 동안 집중하기",
    icon: focus,
    text: "휴대폰을 뒤집고 타이머를 맞춰요. 기본 문제부터 도전 문제까지 풀고 오답을 짚어요.",
  },
  {
    title: "5분 동안 짧은 휴식",
    icon: stretch,
    text: "자리에서 일어나 어깨를 펴고 물을 마셔요. 잠시 쉰 다음, 새 과목으로 넘어가요.",
  },
  {
    title: "4세트 후 긴 휴식",
    icon: relax,
    text: "국어·수학·통합사회·통합과학 4세트(약 2시간)를 마치면 15~30분 동안 푹 쉬며 다음 공부를 준비해요.",
  },
];

export function Authors() {
  const questionRef = useEntranceRef();
  return (
    <section aria-labelledby="authors-title" className="ilseong-section ilseong-authors" id="authors">
      <img alt="" className="ilseong-authors__fabric" src={authorsFabric} loading="lazy" decoding="async" />
      <SectionTitle
        id="authors-title"
        label="일성월심 집필진"
        lead={<>10년의 <span className="ilseong-authors__location">대치동</span> 강사 경력,</>}
      >
        한 가지를 고민했습니다.
      </SectionTitle>
      <blockquote className="ilseong-authors__question" ref={questionRef}>
        <span title="가평군 제공 가평한석봉 중간붓R">“혼자 공부하는 학생이 끝까지 풀 수 있을까?”</span>
      </blockquote>
      <div className="ilseong-copy" data-read="">
        <p>
          개념을 채 이해하기도 전에 어려운 문제를 반복해서 푸는 학생이 많았습니다.
          문제집을 몇 권씩 풀어도 <strong className="ilseong-ink">매번 같은 곳에서 막히니</strong>, 공부에 흥미를 잃고 지쳐 가곤 했습니다.
        </p>
        <p>
          대치동 학원에 다니지 않아도 <strong className="ilseong-ink">기본부터 차근차근 익힐 수 있는</strong> 책을 만들고 싶었습니다.
          그래서 대치동에서 10년 이상 학생들을 가르친 강사와 연세대 재학생 조교들이 모여 일성월심을 만들었습니다.
          8주 동안 수능 전 과목의 개념을 학습하며, <strong className="ilseong-ink">방학이 끝난 뒤에도 이어 갈 공부 습관</strong>을 기르도록 설계했습니다.
        </p>
      </div>
      <p className="ilseong-authors__signature">
        - <span className="ilseong-wordmark" role="img" aria-label="일성월심" /> 제작팀 -
      </p>
    </section>
  );
}

function RoutineStep({ step, index }) {
  const stepRef = useEntranceRef();
  return (
    <li ref={stepRef} style={{ "--step-index": index }}>
      <img alt="" loading="lazy" src={step.icon} />
      <div>
        <h4>{step.title}</h4>
        <p>{step.text}</p>
      </div>
    </li>
  );
}

export function Routine() {
  const cycleRef = useEntranceRef();
  return (
    <section aria-labelledby="routine-title" className="ilseong-section ilseong-routine" id="routine">
      <SectionTitle id="routine-title" lead="개념부터 적용, 심화까지">
        과목별 하루 <KeduLine>20분</KeduLine> 완성
      </SectionTitle>
      <div className="ilseong-routine__cycle" id="pomodoro" ref={cycleRef}>
        <PhotoFrame className="ilseong-routine__photo">
          <img alt="펜을 들고 노트에 필기하는 손" loading="lazy" width="960" height="540" src={writingPhoto} />
        </PhotoFrame>
        <svg aria-hidden="true" viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeLinecap="round">
          {[0, 90, 180, 270].map((angle) => (
            <path key={angle} transform={`rotate(${angle} 50 50)`} d="M36 2A50 50 0 0 0 2 36L0 31M2 36L7 33" />
          ))}
        </svg>
        <ol aria-label="하루 학습 순서">
          {["개념", "기본", "도전", "오답"].map((stage, index) => (
            <li key={stage} style={{ "--stage-index": index }}>{stage}</li>
          ))}
        </ol>
      </div>
      <h3>뽀모도로 공부법, 이렇게 해보세요</h3>
      <ol className="ilseong-routine__steps">
        {steps.map((step, index) => (
          <RoutineStep key={step.title} step={step} index={index} />
        ))}
      </ol>
    </section>
  );
}

export function Research() {
  const rail = useRef(null);
  const [selected, setSelected] = useState(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || selected || window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      typeof IntersectionObserver === "undefined") return;
    const list = rail.current;
    let timer;
    const observer = new IntersectionObserver(([entry]) => {
      clearInterval(timer);
      if (!entry.isIntersecting || list.scrollWidth <= list.clientWidth) return;
      timer = setInterval(() => {
        const width = list.children[1].offsetLeft - list.children[0].offsetLeft;
        const next = (Math.round(list.scrollLeft / width) + 1) % studies.length;
        list.scrollTo({ left: width * next, behavior: "smooth" });
      }, 2600);
    });
    const layout = window.matchMedia("(min-width: 600px)");
    function updateLayout() {
      clearInterval(timer);
      observer.disconnect();
      if (!layout.matches) observer.observe(list);
    }
    updateLayout();
    layout.addEventListener("change", updateLayout);
    return () => {
      layout.removeEventListener("change", updateLayout);
      clearInterval(timer);
      observer.disconnect();
    };
  }, [paused, selected]);
  return (
    <section aria-labelledby="research-title" className="ilseong-section ilseong-research" id="research">
      <SectionTitle id="research-title" label="집중을 오래 유지하려면?" lead="수많은 연구에서 증명된">
        공부법을 적용했어요
      </SectionTitle>
      <div className="ilseong-copy">
        <p>
          일리노이대 연구에서는 단조로운 과제를 하다 잠깐 다른 일을 한 참가자들이 시간이 지나도 주의력을 유지했어요.
        </p>
        <p data-read="">
          일성월심은 이 원리를 적용해 <span className="ilseong-ink">과목별로 집중과 휴식 시간</span>을 나눴어요.
          뽀모도로 타이머로 짧은 시간에도 효율적으로 공부할 수 있도록 설계했어요.
        </p>
      </div>
      <PhotoFrame className="ilseong-research__photo">
        <img alt="일성월심 학습지를 푸는 모습" loading="lazy" src={studyDesk} />
      </PhotoFrame>
      <div
        aria-label="관련 연구 논문 6편"
        className="ilseong-papers"
        onPointerDown={() => setPaused(true)}
        onPointerUp={() => setPaused(false)}
        onPointerCancel={() => setPaused(false)}
        onFocus={(event) => setPaused(event.target.matches(":focus-visible"))}
        onBlur={() => setPaused(false)}
        ref={rail}
        role="group"
      >
        {studies.map((study) => (
          <button
            aria-haspopup="dialog"
            aria-label={`${study.title} 논문 요약 보기`}
            className="ilseong-paper"
            key={study.doi}
            onClick={() => setSelected(study)}
            type="button"
          >
            <img alt="" className="ilseong-paper__cover" loading="lazy" src={study.image} />
            <span className="ilseong-zoom"><SearchIcon size={18} /></span>
          </button>
        ))}
      </div>
      {selected && (
        <DetailDialog
          name="ilseong_paper"
          contentId={selected.doi}
          surface="ilseong_research"
          title={selected.title}
          onClose={() => setSelected(null)}
        >
          <div className="ilseong-paper__summary">
            <strong lang="en">{selected.originalTitle}</strong>
            <p lang="en">{selected.citation}</p>
            <p>{selected.summary}</p>
          </div>
          <a
            className="ilseong-action"
            href={`https://doi.org/${selected.doi}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            논문 원문 보기
          </a>
        </DetailDialog>
      )}
    </section>
  );
}
