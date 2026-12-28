import { ChevronRightIcon } from "../../components/icons";
import { trackContactClick, trackFaqOpen } from "../../lib/analytics";
import { KAKAO_CHANNEL_URL } from "../../lib/supportChannels";
import { faqGroups } from "./faqGroups";
import SectionTitle from "./SectionTitle";
import "./QuestionsAndContact.css";

export function KakaoContact() {
  return (
    <a
      aria-label="수북 카카오톡 채널 문의"
      className="ilseong-contact"
      href={KAKAO_CHANNEL_URL}
      onClick={() => trackContactClick("kakao", "ilseong_floating")}
      target="_blank"
      rel="noopener noreferrer"
      title="수북 카카오톡 채널 문의"
    />
  );
}

export function Questions() {
  return (
    <section aria-labelledby="faq-title" className="ilseong-section ilseong-faq" id="faq">
      <SectionTitle id="faq-title" rise={false}>자주 묻는 질문</SectionTitle>
      {faqGroups.map(({ title, questions }, index) => (
        <div className="ilseong-faq__list" key={title}>
          <h3>{index + 1}. {title}</h3>
          {questions.map(([question, ...paragraphs]) => (
            <details
              key={question}
              onToggle={({ currentTarget }) => {
                if (currentTarget.open) trackFaqOpen({ question, category: title, faqSource: "ilseong_wolsim" });
              }}
            >
              <summary>
                <span aria-hidden="true">Q</span>
                {question}
                <ChevronRightIcon size={18} />
              </summary>
              {paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            </details>
          ))}
        </div>
      ))}
    </section>
  );
}
