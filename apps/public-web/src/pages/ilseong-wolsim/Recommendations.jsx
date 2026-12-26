import SectionTitle from "./SectionTitle";
import "./Recommendations.css";

const recommendations = [
  ["집중이 안 돼 자꾸 휴대폰을 보게 되는 학생", "매일 20분, 타이머와 스티커로 완성하는", "꾸준한 공부 습관"],
  ["3~5등급대에서 성적이 오르지 않아 고민인 학생", "기초부터 심화까지 단계적으로 다지는", "탄탄한 개념 학습"],
  ["고등학교 입학이나 고3 진학 전 수능 전 범위를 훑고 싶은 학생", "8주 만에 완성하는", "수능 전 과목·전 범위 개념 학습"],
  ["학습 계획을 세우는 데 어려움을 느끼는 학생", "하루 분량을 미리 나눠 놓은", "체계적인 학습 계획"],
];

export default function Recommendations() {
  return (
    <section aria-labelledby="recommend-title" className="ilseong-section ilseong-recommend" id="recommend">
      <SectionTitle id="recommend-title">이런 학생들에게 <mark>추천해요</mark></SectionTitle>
      <div className="ilseong-recommend__art" aria-hidden="true">
        <div className="ilseong-recommend__student" />
        <div className="ilseong-recommend__books" />
      </div>
      <table aria-label="고민별 학습 방법">
        <thead>
          <tr>
            <th scope="col">이런 고민이 있다면?</th>
            <th scope="col">일성월심 학습지</th>
          </tr>
        </thead>
        <tbody>
          {recommendations.map(([concern, description, result]) => (
            <tr key={result}>
              <th scope="row">
                {concern}
                <span aria-hidden="true" className="ilseong-recommend__arrow" />
              </th>
              <td>{description}<strong>{result}</strong></td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
