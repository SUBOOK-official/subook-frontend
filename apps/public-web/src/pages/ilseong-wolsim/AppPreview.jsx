import { useState } from "react";
import ask from "../../assets/ilseong-wolsim/app-ask.webp";
import demo from "../../assets/ilseong-wolsim/app-demo.mp4";
import demoCover from "../../assets/ilseong-wolsim/app-demo-cover.webp";
import demoLoop from "../../assets/ilseong-wolsim/app-demo-loop.webp";
import shelf from "../../assets/ilseong-wolsim/app-preview.webp";
import { AppleIcon, BellIcon, CalendarCheckIcon, GooglePlayIcon, MessageCircleIcon } from "../../components/icons";
import { trackTabChange } from "../../lib/analytics";
import LoopVideo from "./LoopVideo";
import SectionTitle from "./SectionTitle";
import { subjects } from "./subjects";
import "./AppPreview.css";

const APP_STORE_URL = "https://apps.apple.com/kr/app/id6835303734";
const books = ["korean", "math", "social", "science"];
const alarmTimes = ["오전 08:00", "오후 06:00", "오후 07:00", "오후 08:00"];
const panels = [
  {
    id: "bookshelf",
    label: "내 책장",
    hint: "과목 표지를 누르면 해당 학습지 구성을 볼 수 있어요.",
  },
  {
    id: "calendar",
    label: "학습 캘린더",
    icon: CalendarCheckIcon,
    hint: "공부한 날에 체크가 쌓여요. 이번 달에는 며칠을 채웠나요?",
    description: "공부를 마친 날짜를 기록해 한 달 진도를 확인해요.",
  },
  {
    id: "alarm",
    label: "과목별 알람",
    icon: BellIcon,
    hint: "스위치로 과목별 알람 설정을 체험해 보세요.",
    description: "학원 가기 전엔 국어, 저녁 식사 후엔 수학. 각자 정한 시간에 알림을 받아요.",
  },
  {
    id: "question",
    label: "질문하기",
    icon: MessageCircleIcon,
    hint: "혼자 풀기 어려웠던 문제는 질문 게시판에 남겨요.",
    title: "TA 질문 게시판",
    description: "해설을 읽어도 막힌다면 풀이와 함께 조교에게 질문을 남겨요.",
  },
];

export default function AppPreview({ onChooseBook }) {
  const [tab, setTab] = useState(0);
  const [alarms, setAlarms] = useState([true, true, true, false]);
  const [days, setDays] = useState(() => Array.from({ length: 28 }, (_, i) => i < 14 && i !== 7));
  const panel = panels[tab];

  function chooseTab(index) {
    if (index === tab) return;
    trackTabChange("ilseong_app", panels[index].id, { fromTab: panel.id });
    setTab(index);
  }

  return (
    <section aria-labelledby="app-title" className="ilseong-section ilseong-app-preview" id="app">
      <SectionTitle id="app-title" label="일성월심 앱">
        가방은 가볍게,<br />
        <span className="ilseong-heading__accent">오늘 공부는 그대로!</span>
      </SectionTitle>
      <div className="ilseong-copy ilseong-copy--lines" data-read="">
        <p>책을 두고 온 날엔 태블릿으로 <span className="ilseong-ink">일성월심 앱</span>을 열어보세요.</p>
        <p>
          학습지를 구매한 계정으로 로그인하면<br />
          <span className="ilseong-ink">전 과목 PDF 파일과 필기 도구</span>를 무료로 제공해요.
        </p>
      </div>
      <div className="ilseong-app__media">
        <LoopVideo
          className="ilseong-app__demo"
          label="앱에서 PDF 확대, 필기와 문제 풀이"
          src={demo}
          poster={demoCover}
          fallback={demoLoop}
        />
        <div className="ilseong-app__stores" role="group" aria-label="일성월심 앱 다운로드">
          <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer">
            <AppleIcon size="1.45em" />
            <span><small>다운로드</small>App Store</span>
          </a>
          <button type="button" disabled>
            <GooglePlayIcon size="1.45em" />
            <span><small>출시 예정</small>Google Play</span>
          </button>
        </div>
      </div>
      <div aria-label="일성월심 앱 체험" className="ilseong-app" role="group">
        <p className="ilseong-app__hint">{panel.hint}</p>
        <div className="ilseong-tablet">
          <div className="ilseong-tabs ilseong-tablet__tabs" role="group" aria-label="앱 기능">
            {panels.map(({ label }, index) => (
              <button aria-pressed={tab === index} key={label} onClick={() => chooseTab(index)} type="button">
                {label}
              </button>
            ))}
          </div>
          <div className="ilseong-tablet__display">
            {tab === 0 && (
              <div className="ilseong-tablet__books">
                <img alt="" decoding="async" loading="eager" src={shelf} />
                {books.map((id) => (
                  <a
                    aria-label={`${subjects[id].label} 상세 구성 보기`}
                    data-surface="app_preview"
                    href="#curriculum"
                    key={id}
                    onClick={() => onChooseBook(id)}
                  />
                ))}
              </div>
            )}
            {tab === 1 && (
              <div className="ilseong-tabs ilseong-tablet__days">
                {days.map((checked, i) => (
                  <button
                    aria-label={`${i + 1}일 공부 완료`}
                    aria-pressed={checked}
                    key={i}
                    onClick={() => setDays(days.map((day, j) => i === j ? !day : day))}
                    type="button"
                  >
                    {checked ? "✓" : i + 1}
                  </button>
                ))}
              </div>
            )}
            {tab === 2 && (
              <div className="ilseong-tablet__switches">
                {books.map((id, i) => (
                  <button
                    aria-checked={alarms[i]}
                    aria-label={`${subjects[id].label} ${alarmTimes[i]} 알람 체험`}
                    key={id}
                    onClick={() => setAlarms(alarms.map((alarm, j) => i === j ? !alarm : alarm))}
                    role="switch"
                    type="button"
                  >
                    {subjects[id].label}
                    <span>{alarmTimes[i]}</span>
                  </button>
                ))}
              </div>
            )}
            {tab === 3 && (
              <div className="ilseong-tablet__chat">
                <img
                  alt="10번째 항은 왜 공차를 9번만 더하나요? 첫째항에서 두 번째 항까지는 한 번, 열 번째 항까지는 총 아홉 번이에요."
                  decoding="async"
                  src={ask}
                />
              </div>
            )}
          </div>
        </div>
      </div>
      <dl className="ilseong-app__features">
        {panels.map(({ label, title, description, icon: Icon }) => description && (
          <div key={label}>
            <dt><Icon size="1.45em" />{title ?? label}</dt>
            <dd>{description}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
