import { Fragment, useEffect, useRef, useState } from "react";
import { trackTabChange } from "../../lib/analytics";
import { useInViewOnce } from "../../lib/useInViewOnce";
import SectionTitle from "./SectionTitle";
import { solutions, solutionsIntro, solutionsTitle } from "./solutionSamples";
import { subjects } from "./subjects";
import { useEntranceRef } from "./useEntranceRef";
import "./Solutions.css";

const picture = (name) => new URL(`../../assets/ilseong-wolsim/solutions/${name}.webp`, import.meta.url).href;

function Sheet({ kind, name, book, number, page, size, children }) {
  return (
    <figure className="ilseong-solution__sheet">
      <figcaption><strong>{kind}</strong>{book} {page}쪽</figcaption>
      <div className="ilseong-solution__picture">
        <img alt={`${book} ${number} ${kind}`} height={size[1]} loading="lazy" src={picture(name)} width={size[0]} />
        {children}
      </div>
    </figure>
  );
}

function RedPencil({ area: [top, height] }) {
  const ref = useEntranceRef();
  return (
    <span aria-hidden="true" className="ilseong-solution__ring" ref={ref} style={{ top: `${top}%`, height: `${height}%` }}>
      <svg preserveAspectRatio="none" viewBox="0 0 100 100">
        <path d="M9 7C32-3 72-2 95 5c6 14 5 70 1 87-24 11-68 10-92 3C-1 78-1 25 4 10 12 3 24 1 40-1" />
      </svg>
    </span>
  );
}

// 처음에는 문제만 보여 주고, 답을 고르거나 바로 보기를 누르면 해설을 연다.
function Sample({ id }) {
  const { week, number, page, solutionPage, questionSize, solutionSize, trap, answers } = solutions[id];
  // null: 아직 안 엶, 0: 답을 고르지 않고 바로 보기, 1~5: 고른 답
  const [picked, setPicked] = useState(null);
  const pickRef = useRef(null);
  const verdictRef = useRef(null);
  const opened = picked !== null;
  // 바로 보기에서는 가장 빠지기 쉬운 오답을 골랐을 때의 설명을 보여 준다.
  const [verdict, reasons, area] = answers[(picked || trap) - 1];
  const book = `${subjects[id].label} ${week}주차`;

  // 답을 누르자마자 해설이 보이도록 버튼이 화면에 들어올 때 그림을 미리 받아 둔다.
  useInViewOnce(pickRef, () => { new Image().src = picture(`${id}-solution`); });

  useEffect(() => {
    if (!opened) return;
    verdictRef.current?.scrollIntoView({ block: "nearest" });
    // 바로 보기 버튼은 누르면 사라지므로, 키보드로 보던 자리를 이어 준다.
    if (picked === 0) verdictRef.current?.focus({ preventScroll: true });
  }, [opened, picked]);

  return (
    <div className={`ilseong-solution${opened ? " is-opened" : ""}`} data-subject={id} id="solution-sample">
      <div className="ilseong-solution__problem">
        <Sheet book={book} kind="문제" name={`${id}-question`} number={number} page={page} size={questionSize} />
        <div aria-labelledby="solution-pick" className="ilseong-solution__pick" ref={pickRef} role="group">
          <p id="solution-pick">몇 번을 골랐나요?</p>
          {answers.map((_, index) => (
            <button
              aria-label={`${index + 1}번`}
              aria-pressed={index + 1 === picked}
              key={index}
              onClick={() => setPicked(index + 1)}
              type="button"
            >
              {index + 1}
            </button>
          ))}
        </div>
        {!opened && (
          <button className="ilseong-solution__peek" onClick={() => setPicked(0)} type="button">해설 바로 보기</button>
        )}
        <div aria-live="polite" className="ilseong-solution__verdict" ref={verdictRef} tabIndex={-1}>
          {opened && (
            <>
              {picked === 0 && <p className="ilseong-solution__assume">헷갈리기 쉬운 {trap}번을 골랐다면</p>}
              <h3>{verdict}</h3>
              <p className="ilseong-solution__reasons">{reasons.map((sentence) => <span key={sentence}>{sentence} </span>)}</p>
            </>
          )}
        </div>
      </div>
      {opened && (
        <Sheet book={book} kind="해설" name={`${id}-solution`} number={number} page={solutionPage} size={solutionSize}>
          <RedPencil area={area} key={picked} />
        </Sheet>
      )}
    </div>
  );
}

export default function Solutions() {
  const [selected, setSelected] = useState("math");

  function choose(id) {
    if (id === selected) return;
    trackTabChange("ilseong_solutions", id, { fromTab: selected });
    setSelected(id);
  }

  return (
    <section aria-labelledby="solutions-title" className="ilseong-section ilseong-solutions" id="solutions">
      <SectionTitle id="solutions-title">
        <span>{solutionsTitle[0]}</span><br />{solutionsTitle[1]}
      </SectionTitle>
      <p className="ilseong-copy ilseong-copy--lines" data-read="">
        {solutionsIntro.map(([before, ink, after], index) => (
          <Fragment key={index}>
            {index > 0 && <br />}{before}{ink && <span className="ilseong-ink">{ink}</span>}{after}
          </Fragment>
        ))}
      </p>
      <div aria-label="해설 과목" className="ilseong-tabs ilseong-subjects" role="group">
        {Object.keys(solutions).map((id) => (
          <button
            aria-controls="solution-sample"
            aria-pressed={id === selected}
            key={id}
            onClick={() => choose(id)}
            type="button"
          >
            {subjects[id].label}
          </button>
        ))}
      </div>
      <Sample id={selected} key={selected} />
    </section>
  );
}
