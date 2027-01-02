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

// 해설 그림 위의 빨간 펜 자국 하나. 그림과 같은 픽셀 단위로 그려야 늘어나거나 찌그러지지 않는다.
function PenMark({ kind, picture, box: [x, y, width, height], order, path }) {
  const ref = useEntranceRef();
  const percent = (value, whole) => `${(value / whole) * 100}%`;
  return (
    <span
      aria-hidden="true"
      className={`ilseong-solution__mark ilseong-solution__mark--${kind}`}
      ref={ref}
      style={{
        "--order": order,
        left: percent(x, picture[0]),
        top: percent(y, picture[1]),
        width: percent(width, picture[0]),
        height: percent(height, picture[1]),
      }}
    >
      <svg viewBox={`0 0 ${width} ${height}`}><path d={path} pathLength="1" /></svg>
    </span>
  );
}

// 오답 번호에는 동그라미, 이유가 적힌 말에는 밑줄
function RedPen({ picture, lines, numberY }) {
  return (
    <>
      {numberY && (
        <PenMark
          box={[-10, numberY - 29, 58, 58]}
          kind="circle"
          order={0}
          path="M39 1C15-6-3 14 0 32c3 19 19 28 33 26 18-3 27-19 24-35C54 7 38-3 20 2"
          picture={picture}
        />
      )}
      {lines.map(([from, to, y], index) => {
        const width = to - from;
        const bow = Math.min(5, width / 60);
        return (
          <PenMark
            box={[from, y - 6, width, 12]}
            key={y}
            kind="line"
            order={index + (numberY ? 1 : 0)}
            path={`M0 6C${width * 0.3} ${6 - bow} ${width * 0.68} ${6 + bow * 0.6} ${width} 4C${width * 0.7} ${11 + bow * 0.6} ${width * 0.3} ${12 - bow} 0 6Z`}
            picture={picture}
          />
        );
      })}
    </>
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
  const [verdict, reasons, lines, numberY] = answers[(picked || trap) - 1];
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
          <RedPen key={picked} lines={lines} numberY={numberY} picture={solutionSize} />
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
