import { Fragment, useState } from "react";
import koreanQuestion from "../../assets/ilseong-wolsim/korean-question-detail.png";
import scienceQuestion from "../../assets/ilseong-wolsim/science-question.png";
import socialQuestion from "../../assets/ilseong-wolsim/social-question.png";
import { ChevronLeftIcon, ChevronRightIcon } from "../../components/icons";
import { trackCarouselNavigate, trackTabChange } from "../../lib/analytics";
import AppPreview from "./AppPreview";
import DetailDialog from "./DetailDialog";
import Goods from "./Goods";
import PackageContents from "./PackageContents";
import SectionTitle from "./SectionTitle";
import Solutions from "./Solutions";
import { questions, subjects } from "./subjects";
import "./ProductSections.css";

const questionImages = { korean: koreanQuestion, social: socialQuestion, science: scienceQuestion };
const curriculumOrder = ["korean", "math", "voca", "social", "science", "arrival"];
const weeklyPreview = ["1주차 표지", "1주차 목차", "개념 1", "개념 2", "문제 1", "문제 2"];
const previewBySubject = {
  voca: ["VOCA 1200 표지", "목차", "1일차 어휘 1", "1일차 어휘 2", "1주차 복습 문제 1", "1주차 복습 문제 2"],
  arrival: ["표지", "목차", "대표 기출 및 변형 문제", "변형 문제"],
};

function SubjectTabs({ selected, onSelect }) {
  return (
    <div aria-label="상세 구성 과목" className="ilseong-tabs ilseong-subjects ilseong-subjects--curriculum" role="group">
      {curriculumOrder.map((id) => (
        <button
          aria-pressed={id === selected}
          aria-controls="preview"
          key={id}
          onClick={() => onSelect(id)}
          type="button"
        >
          {subjects[id].label}{id === "arrival" && " (선택)"}
        </button>
      ))}
    </div>
  );
}

function BookPreview({ subject }) {
  const [firstPage, setFirstPage] = useState(1);
  const [open, setOpen] = useState(false);
  const label = subjects[subject].label;
  const pageLabels = previewBySubject[subject] ?? weeklyPreview;
  const range = `${firstPage}–${firstPage + 1}`;
  const title = `${label} 미리보기 ${range}쪽`;
  const pages = [firstPage, firstPage + 1].map((page) => (
    <img
      alt={`${label} ${pageLabels[page - 1]}`}
      key={page}
      loading="lazy"
      src={new URL(`../../assets/ilseong-wolsim/preview/week1/${subject}-${page}.webp`, import.meta.url).href}
    />
  ));

  function turnTo(next) {
    trackCarouselNavigate("ilseong_book_preview", "arrow", next > firstPage ? "next" : "prev", {
      contentId: subject, pageNumber: next,
    });
    setFirstPage(next);
  }

  const controls = (
    <div className="ilseong-spread__controls">
      <button aria-label="이전 미리보기" disabled={firstPage === 1} onClick={() => turnTo(firstPage - 2)} type="button">
        <ChevronLeftIcon size={22} />
      </button>
      <span aria-live="polite">{range} / {pageLabels.length}</span>
      <button
        aria-label="다음 미리보기"
        disabled={firstPage + 1 === pageLabels.length}
        onClick={() => turnTo(firstPage + 2)}
        type="button"
      >
        <ChevronRightIcon size={22} />
      </button>
    </div>
  );

  return (
    <div className="ilseong-samples" id="book-samples">
      <figure>
        <button
          aria-haspopup="dialog"
          aria-label={`${title} 확대`}
          className="ilseong-spread"
          onClick={() => setOpen(true)}
          type="button"
        >
          {pages}
        </button>
        <figcaption>{label} 교재 미리보기</figcaption>
      </figure>
      {controls}
      {open && (
        <DetailDialog
          name="ilseong_book_preview"
          contentId={subject}
          surface="ilseong_curriculum"
          title={title}
          onClose={() => setOpen(false)}
        >
          {controls}
          <div className="ilseong-samples__pages">{pages}</div>
        </DetailDialog>
      )}
    </div>
  );
}

function Curriculum({ selected, onSelect }) {
  const subject = subjects[selected];
  return (
    <section aria-labelledby="curriculum-title" className="ilseong-section ilseong-curriculum" id="curriculum">
      <SectionTitle compact id="curriculum-title">과목별 상세 구성</SectionTitle>
      <p className="ilseong-copy ilseong-copy--lines" data-read="">
        국어·수학·통합사회·통합과학은 <span className="ilseong-ink">주차별로 한 권씩</span>,<br />
        영어는 <span className="ilseong-ink">매일 25개의 단어</span>를 8주간 학습해요.
      </p>
      <SubjectTabs onSelect={onSelect} selected={selected} />
      <div className="ilseong-book" id="preview">
        <BookPreview key={selected} subject={selected} />
        <div className="ilseong-panel" aria-live="polite" id="curriculum-plan">
          <h3>{subject.title}</h3>
          <div className="ilseong-schedule">
            <p>{subject.description}</p>
            <dl>
              {subject.schedule.map(([week, content]) => (
                <div key={week}><dt>{week}</dt><dd>{content}</dd></div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}

function QuestionDetails({ label, answer, children }) {
  return (
    <details
      className="ilseong-question__details"
      onToggle={({ currentTarget }) => {
        if (currentTarget.open) currentTarget.scrollIntoView({ block: "nearest" });
      }}
    >
      <summary>
        {label}
        {answer && <span>{answer}</span>}
        <ChevronRightIcon size={20} />
      </summary>
      {children}
    </details>
  );
}

function ExamQuestions() {
  const [selected, setSelected] = useState("korean");
  const question = questions[selected];
  const title = `${subjects[selected].label} 8주차 ${question.page}쪽`;

  function choose(id) {
    if (id === selected) return;
    trackTabChange("ilseong_questions", id, { fromTab: selected });
    setSelected(id);
  }

  return (
    <section aria-labelledby="questions-title" className="ilseong-section ilseong-questions" id="questions">
      <SectionTitle compact id="questions-title" lead="2028 수능 개정">
        이젠 공부 방법부터 달라져야 합니다.
      </SectionTitle>
      <p className="ilseong-copy ilseong-copy--lines ilseong-copy--wide" data-read="">
        일성월심은 개정 교육과정에 맞춰 내용을 구성하고,<br />
        여러 과목의 개념을 연결해야 풀리는 <span className="ilseong-ink">융합형 변형 문항</span>을 수록해<br />
        2028 수능에 대비할 수 있도록 만들었습니다.
      </p>
      <div aria-label="융합 문항 과목" className="ilseong-tabs ilseong-subjects" role="group">
        {Object.keys(questions).map((id) => (
          <button
            aria-controls="question-preview question-explanation"
            aria-pressed={id === selected}
            key={id}
            onClick={() => choose(id)}
            type="button"
          >
            {subjects[id].label}
          </button>
        ))}
      </div>
      <div className="ilseong-question" id="question-preview">
        <h3 aria-live="polite">{title}</h3>
        <figure>
          <div className="ilseong-question__sheet" data-subject={selected} key={selected}>
            {question.number && (
              <div className="ilseong-question__strip"><span>{question.number}</span></div>
            )}
            <img alt={`${title} 융합형 문항`} loading="lazy" src={questionImages[selected]} />
          </div>
        </figure>
        {question.choices && (
          <QuestionDetails label="선택지">
            <ol>
              {question.choices.map((choice, index) => (
                <li key={choice}><span>{"①②③④⑤"[index]}</span>{choice}</li>
              ))}
            </ol>
          </QuestionDetails>
        )}
      </div>
      <div className="ilseong-question__summary" id="question-explanation">
        <p aria-live="polite">
          {question.connections.map(([subject, detail], index) => (
            <Fragment key={subject}>
              {index > 0 && " "}<strong>{subject}</strong>{detail}
            </Fragment>
          ))}
        </p>
        <QuestionDetails key={selected} label="정답과 해설" answer={question.answer}>
          {question.explanation.map((text) => <p key={text}>{text}</p>)}
        </QuestionDetails>
      </div>
    </section>
  );
}

export default function ProductSections() {
  const [subject, setSubject] = useState("korean");
  const [selectedGood, setSelectedGood] = useState(null);

  function chooseSubject(id) {
    if (id === subject) return;
    trackTabChange("ilseong_curriculum", id, { fromTab: subject });
    setSubject(id);
  }

  return (
    <>
      <PackageContents
        onChooseBook={chooseSubject}
        onSelectGood={(good) => setSelectedGood({ ...good, surface: "ilseong_package" })}
      />
      <Curriculum onSelect={chooseSubject} selected={subject} />
      <Solutions />
      <ExamQuestions />
      <AppPreview onChooseBook={chooseSubject} />
      <Goods item={selectedGood} onSelect={setSelectedGood} />
    </>
  );
}
