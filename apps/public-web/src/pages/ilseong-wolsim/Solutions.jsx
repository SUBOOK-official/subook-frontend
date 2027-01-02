import { Fragment, useState } from "react";
import { trackTabChange } from "../../lib/analytics";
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

function Sample({ id }) {
  const { week, number, page, solutionPage, questionSize, solutionSize, picked: firstPick, answers } = solutions[id];
  const [picked, setPicked] = useState(firstPick);
  const [verdict, reasons, area] = answers[picked - 1];
  const book = `${subjects[id].label} ${week}주차`;
  return (
    <div className="ilseong-solution" data-subject={id} id="solution-sample">
      <Sheet book={book} kind="문제" name={`${id}-question`} number={number} page={page} size={questionSize} />
      <div className="ilseong-solution__answer">
        <div aria-labelledby="solution-pick" className="ilseong-solution__pick" role="group">
          <p id="solution-pick">{picked}번을 골랐다면?</p>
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
        <div aria-live="polite" className="ilseong-solution__verdict">
          <h3>{verdict}</h3>
          <p>{reasons.map((sentence) => <span key={sentence}>{sentence} </span>)}</p>
        </div>
        <Sheet book={book} kind="해설" name={`${id}-solution`} number={number} page={solutionPage} size={solutionSize}>
          <RedPencil area={area} key={picked} />
        </Sheet>
      </div>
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
