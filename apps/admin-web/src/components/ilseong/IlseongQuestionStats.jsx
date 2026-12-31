import { useState } from "react";
import { useIlseongData } from "../../lib/ilseongAdmin";
import { formatCount } from "../../lib/ilseongFormat";
import { minutesText, rateText } from "../../lib/ilseongQuestions";
import { EmptyNote, ErrorNote, LoadingNote, Section, SubjectDot, TABLE_CLASS, TD_CLASS, TH_CLASS } from "./IlseongUi";

// 숫자 — 제때 답하고 있는지, 어느 과목과 쪽에서 많이 묻는지. 많이 묻는 쪽은 해설을 보충할 곳을 찾는 데 쓴다.

const PERIODS = [7, 14, 30, 90];

export default function IlseongQuestionStats() {
  const [days, setDays] = useState(14);
  const stats = useIlseongData(`/api/admin/questions/stats?days=${days}`, { keepPrevious: true });
  const data = stats.data;
  const most = Math.max(1, ...(data?.subjects ?? []).map((subject) => subject.count));

  const tiles = data ? [
    ["들어온 질문", `${formatCount(data.asked)}개`, "이어 물은 것은 빼고 세요"],
    ["제때 답한 비율", rateText(data.onTime), "답할 시각 안에 보낸 답"],
    ["답하는 데 걸린 시간", minutesText(data.averageMinutes), "물은 때부터 답한 때까지 평균. 쉬는 날도 들어가요"],
    ["한 번에 이해한 비율", rateText(data.understoodAtOnce), "이어 묻지 않고 [이해했어요]를 누른 질문"],
    ["되물은 비율", rateText(data.askedBack), "높으면 답할 수 있는 것도 되묻는지 살펴보세요"],
  ] : [];

  return (
    <div className="space-y-4">
      {!data ? <ErrorNote error={stats.error} onRetry={() => void stats.reload()} /> : null}
      {stats.loading && !data ? <LoadingNote /> : null}
      {data ? (
        <>
          <Section
            right={
              <div aria-label="기간" className="inline-flex gap-1 rounded-xl bg-slate-100 p-1" role="group">
                {PERIODS.map((period) => (
                  <button aria-pressed={days === period} className={`rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors ${days === period ? "bg-white text-slate-900 shadow" : "text-slate-500 hover:text-slate-800"}`} key={period} onClick={() => setDays(period)} type="button">{period}일</button>
                ))}
              </div>
            }
            title={`최근 ${data.days}일`}
          >
            <dl className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 xl:grid-cols-5">
              {tiles.map(([label, value, note]) => (
                <div key={label}>
                  <dt className="text-[13px] text-slate-500">{label}</dt>
                  <dd className="mt-0.5 text-xl font-bold tabular-nums text-slate-900">{value}</dd>
                  <dd className="mt-0.5 text-[13px] leading-snug text-slate-500">{note}</dd>
                </div>
              ))}
            </dl>
          </Section>
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Section title="과목마다 들어온 질문">
              {data.subjects.length === 0 ? <EmptyNote>이 기간에 들어온 질문이 없어요.</EmptyNote> : (
                <ul className="space-y-3">
                  {data.subjects.map((subject) => (
                    <li className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)_3rem] items-center gap-3 text-sm" key={subject.name}>
                      <span className="truncate font-semibold text-slate-800"><SubjectDot color={subject.color} />{subject.name}</span>
                      <span aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full" style={{ background: subject.color, width: `${(subject.count / most) * 100}%` }} /></span>
                      <span className="text-right tabular-nums text-slate-700">{formatCount(subject.count)}개</span>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
            <Section title="많이 물은 쪽">
              {data.pages.length === 0 ? <EmptyNote>이 기간에 들어온 질문이 없어요.</EmptyNote> : (
                <table className={TABLE_CLASS}>
                  <thead><tr><th className={TH_CLASS}>교재</th><th className={TH_CLASS}>쪽</th><th className={`${TH_CLASS} !pr-0 text-right`}>질문</th></tr></thead>
                  <tbody>
                    {data.pages.map((page) => (
                      <tr key={`${page.book}-${page.page}`}>
                        <td className={`${TD_CLASS} font-semibold`}>{page.book}</td>
                        <td className={`${TD_CLASS} whitespace-nowrap tabular-nums`}>{page.page}쪽</td>
                        <td className={`${TD_CLASS} whitespace-nowrap !pr-0 text-right tabular-nums`}>{formatCount(page.count)}개</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Section>
          </div>
        </>
      ) : null}
    </div>
  );
}
