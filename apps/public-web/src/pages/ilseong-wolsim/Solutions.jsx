import { useState } from "react";
import { trackTabChange } from "../../lib/analytics";
import DetailDialog from "./DetailDialog";
import SectionTitle from "./SectionTitle";
import { solutionPageCount, solutions } from "./solutionSamples";
import { subjects } from "./subjects";
import "./Solutions.css";

const picture = (name) => new URL(`../../assets/ilseong-wolsim/solutions/${name}.webp`, import.meta.url).href;

export default function Solutions() {
  const [selected, setSelected] = useState("korean");
  const [open, setOpen] = useState(false);
  const { week, number, page, solutionPage, questionSize, solutionSize, summary } = solutions[selected];
  const book = `${subjects[selected].label} ${week}주차`;

  function choose(id) {
    if (id === selected) return;
    trackTabChange("ilseong_solutions", id, { fromTab: selected });
    setSelected(id);
  }

  return (
    <section aria-labelledby="solutions-title" className="ilseong-section ilseong-solutions" id="solutions">
      <SectionTitle compact id="solutions-title">정답과 해설 미리보기</SectionTitle>
      <p className="ilseong-copy ilseong-copy--lines" data-read="">
        국어·수학·통합사회·통합과학 32권에<br />
        <span className="ilseong-ink">해설이 모두 {solutionPageCount}쪽</span> 들어 있어요.<br />
        학습지에 실린 문제와 해설을 그대로 보여 드려요.
      </p>
      <div aria-label="해설 미리보기 과목" className="ilseong-tabs ilseong-subjects" role="group">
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
      <div className="ilseong-solution" data-subject={selected} id="solution-sample" key={selected}>
        <figure className="ilseong-solution__sheet">
          <figcaption><strong>문제</strong>{book} {page}쪽</figcaption>
          <img
            alt={`${book} ${number} 문제`}
            height={questionSize[1]}
            loading="lazy"
            src={picture(`${selected}-question`)}
            width={questionSize[0]}
          />
        </figure>
        <div className="ilseong-solution__answer">
          <figure className="ilseong-solution__sheet">
            <figcaption><strong>해설</strong>{book} {solutionPage}쪽</figcaption>
            <img
              alt={`${book} ${number} 해설`}
              height={solutionSize[1]}
              loading="lazy"
              src={picture(`${selected}-solution`)}
              width={solutionSize[0]}
            />
          </figure>
          <p>{summary}</p>
          <button aria-haspopup="dialog" onClick={() => setOpen(true)} type="button">
            해설 {solutionPage}쪽 전체 보기
          </button>
        </div>
      </div>
      {open && (
        <DetailDialog
          name="ilseong_solution_page"
          contentId={selected}
          surface="ilseong_solutions"
          title={`${book} 해설 ${solutionPage}쪽`}
          onClose={() => setOpen(false)}
        >
          <div aria-label={`해설 ${solutionPage}쪽`} className="ilseong-solution__page" role="group" tabIndex={0}>
            <img
              alt={`${book} 해설 ${solutionPage}쪽 전체`}
              height={2033}
              src={picture(`${selected}-page`)}
              width={1440}
            />
          </div>
        </DetailDialog>
      )}
    </section>
  );
}
