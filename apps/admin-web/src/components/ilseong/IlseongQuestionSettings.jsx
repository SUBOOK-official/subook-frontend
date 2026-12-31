import { useState } from "react";
import { BusyText } from "../Loading";
import { ilseongAdmin } from "../../lib/ilseongAdmin";
import { formatDate, formatDateTime } from "../../lib/ilseongFormat";
import { PAUSE_MESSAGE_MAX, TEMPLATE_BODY_MAX, TEMPLATE_TITLE_MAX, dayText, koreanDay } from "../../lib/ilseongQuestions";
import { NameCard } from "./IlseongQuestions";
import { Badge, Disclosure, EmptyNote, ErrorNote, FIELD_CLASS, Field, SMALL_BUTTON, Section, useIlseongFeedback } from "./IlseongUi";

// 질문 설정. 바꾸면 앱 서버가 새 설정을 통째로 돌려주고, 화면은 그것으로 바꿔 그린다(onChange).

const BASE = "/api/admin/questions/settings";

export default function IlseongQuestionSettings({ settings, onChange }) {
  const { toast } = useIlseongFeedback();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  /** 저장하고 새 설정을 받는다. 되면 true. where = 오류를 보여 줄 칸. */
  const save = async (where, method, path, body, done) => {
    setBusy(true);
    setError(null);
    try {
      onChange(await ilseongAdmin.request(method, `${BASE}${path}`, body));
      toast(done);
      return true;
    } catch (saveError) {
      setError({ where, error: saveError });
      return false;
    } finally {
      setBusy(false);
    }
  };
  const part = { settings, busy, save, errorAt: (where) => (error?.where === where ? error.error : null) };

  return (
    <div className="space-y-4">
      <OpenCard {...part} />
      <Testers {...part} />
      <PauseCard {...part} />
      <AlertCard settings={settings} />
      <OffDays {...part} />
      <Templates {...part} />
      <NameCard current={settings.myName ?? ""} onSaved={onChange} />
      <Blocks {...part} />
    </div>
  );
}

// ── 질문 받기 ────────────────────────────────────────────────

function OpenCard({ settings, busy, save, errorAt }) {
  return (
    <Section sub="켜면 그 학습지를 등록한 학생이 앱에서 질문할 수 있어요. 질문 기간은 학생이 교재를 등록한 날부터 세고, 켜기 전에 등록한 학생은 처음 켠 날부터 세요." title="질문 받기">
      <ErrorNote className="mb-3" error={errorAt("series")} />
      {settings.series.length === 0 ? <EmptyNote>아직 학습지가 없어요.</EmptyNote> : null}
      <ul className="divide-y divide-slate-100">
        {settings.series.map((series) => <SeriesRow busy={busy} key={series.id} save={save} series={series} />)}
      </ul>
    </Section>
  );
}

function SeriesRow({ series, busy, save }) {
  const { confirm } = useIlseongFeedback();
  const [months, setMonths] = useState(String(series.months));
  const changed = months !== "" && Number(months) !== series.months;
  const put = (open, count, done) => save("series", "PUT", `/series/${series.id}`, { open, months: count }, done);

  const toggle = async () => {
    const ok = await confirm(series.open
      ? { title: `${series.name}의 질문을 그만 받을까요?`, message: "학생이 새 질문을 보낼 수 없어요. 이미 온 질문과 답은 그대로 남아요. 며칠만 쉬려면 아래의 [질문 잠시 받지 않기]를 써 주세요. 그러면 쉰 만큼 학생의 질문 기간이 늘어나요.", confirm: "그만 받기", danger: true }
      : { title: `${series.name}의 질문을 받을까요?`, message: `바로 학생의 앱에서 질문할 수 있게 돼요.${series.openedAt ? "" : "\n\n질문 기능이 들어간 앱이 스토어에 나온 뒤에 켜 주세요. 이미 교재를 등록한 학생의 질문 기간을 오늘부터 세기 때문이에요. 바뀐 약관을 알린 날부터 7일이 지났는지도 확인해 주세요."}`, confirm: "질문 받기" });
    if (ok) await put(!series.open, series.months, series.open ? "질문을 받지 않아요" : "질문을 받아요");
  };

  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-3 py-4 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1 basis-[12rem]">
        <p className="text-[15px] font-semibold text-slate-900">{series.name} <span className="ml-1">{series.open ? <Badge tone="green">받는 중</Badge> : <Badge>받지 않음</Badge>}</span></p>
        {series.openedAt ? <p className="mt-0.5 text-[13px] text-slate-500">{formatDate(series.openedAt)}에 처음 켰어요</p> : null}
      </div>
      <form className="flex items-center gap-2 text-sm text-slate-600" onSubmit={(event) => { event.preventDefault(); void put(series.open, Number(months), "질문 기간을 바꿨어요"); }}>
        <label className="flex items-center gap-2">질문 기간
          <input className={`${FIELD_CLASS} !w-16 text-center tabular-nums`} disabled={busy} inputMode="numeric" onChange={(event) => setMonths(event.target.value.replace(/\D/g, "").slice(0, 2))} value={months} />
        </label>개월
        {changed ? <button className={`btn-primary !w-auto ${SMALL_BUTTON}`} disabled={busy} type="submit">저장</button> : null}
      </form>
      <button className={`${series.open ? "btn-secondary" : "btn-primary !w-auto"} ${SMALL_BUTTON}`} disabled={busy} onClick={() => void toggle()} type="button">{series.open ? "그만 받기" : "질문 받기"}</button>
    </li>
  );
}

// ── 먼저 써 보는 계정 ────────────────────────────────────────

function Testers({ settings, busy, save, errorAt }) {
  const { confirm } = useIlseongFeedback();
  const [number, setNumber] = useState("");
  const testers = settings.testers ?? [];
  const add = async (event) => {
    event.preventDefault();
    if (await save("tester", "PUT", `/testers/${number}`, undefined, "이제 이 계정으로 질문할 수 있어요")) setNumber("");
  };
  const remove = async (tester) => {
    const ok = await confirm({ title: "이 계정을 뺄까요?", message: `학생 ${tester.studentNo}\n\n[질문 받기]를 켜기 전에는 새 질문을 보낼 수 없게 돼요. 이미 보낸 질문과 답은 그대로 남아요.`, confirm: "빼기" });
    if (ok) await save("tester", "DELETE", `/testers/${tester.studentNo}`, undefined, "뺐어요");
  };
  return (
    <Disclosure
      defaultOpen={testers.length > 0}
      sub={testers.length > 0 ? `${testers.length}개` : "학생에게 열기 전에 운영진이 앱에서 질문을 보내 볼 때 써요."}
      title="먼저 써 보는 계정"
    >
      <p className="mb-4 text-sm leading-relaxed text-slate-500">여기에 넣은 계정은 [질문 받기]를 켜지 않아도 앱에 질문 탭이 보여요. 앱 버전 1.1.0부터 보이고, 그 계정에 교재가 등록되어 있어야 해요.</p>
      <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => void add(event)}>
        <Field className="w-[180px]" label="앱 회원 번호">
          <input className={`${FIELD_CLASS} tabular-nums`} disabled={busy} inputMode="numeric" onChange={(event) => setNumber(event.target.value.replace(/\D/g, "").slice(0, 12))} placeholder="예: 12" value={number} />
        </Field>
        <button className="btn-secondary !px-4 !py-2.5" disabled={busy || !number} type="submit">넣기</button>
      </form>
      <p className="mt-2 text-[13px] text-slate-500">번호는 [학생·문의]에서 그 계정을 찾으면 나와요.</p>
      <ErrorNote className="mt-3" error={errorAt("tester")} />
      <ul className="mt-2 divide-y divide-slate-100">
        {testers.map((tester) => (
          <li className="flex items-center justify-between gap-3 py-3 text-sm" key={tester.studentNo}>
            <span className="text-slate-800"><strong className="font-semibold">학생 {tester.studentNo}</strong> · {formatDate(tester.createdAt)}에 넣음</span>
            <button className={`btn-secondary ${SMALL_BUTTON}`} disabled={busy} onClick={() => void remove(tester)} type="button">빼기</button>
          </li>
        ))}
      </ul>
    </Disclosure>
  );
}

// ── 잠시 받지 않기 ───────────────────────────────────────────

function PauseCard({ settings, busy, save, errorAt }) {
  const { pause } = settings;
  const [message, setMessage] = useState(pause?.message ?? "");
  const [reopenOn, setReopenOn] = useState(pause?.reopenOn ?? "");
  const submit = async (event) => {
    event.preventDefault();
    await save("pause", "PUT", "/pause", { message, reopenOn }, pause ? "바꿨어요" : "새 질문을 잠시 받지 않아요");
  };
  return (
    <Section
      right={pause ? <Badge tone="orange">받지 않는 중</Badge> : null}
      sub="질문이 몰리거나 운영진이 쉴 때 새 질문만 잠시 막아요. 이미 온 질문과 이어 묻기는 그대로예요. 쉰 날만큼 학생의 질문 기간이 늘어나고, 다시 여는 날이 되면 저절로 열려요."
      title="질문 잠시 받지 않기"
    >
      <form className="space-y-4" onSubmit={(event) => void submit(event)}>
        <div className="grid gap-4 sm:grid-cols-[200px_minmax(0,1fr)]">
          <Field label="다시 여는 날">
            <input className={FIELD_CLASS} disabled={busy} min={koreanDay(1)} onChange={(event) => setReopenOn(event.target.value)} required type="date" value={reopenOn} />
          </Field>
          <Field label="학생에게 보일 글(비워도 돼요)">
            <input className={FIELD_CLASS} disabled={busy} maxLength={PAUSE_MESSAGE_MAX} onChange={(event) => setMessage(event.target.value)} placeholder="예: 설 연휴 동안 질문을 쉬어요." value={message} />
          </Field>
        </div>
        <ErrorNote error={errorAt("pause")} />
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary !px-4 !py-2" disabled={busy || !reopenOn} type="submit">{pause ? "바꾼 것 저장" : "잠시 받지 않기"}</button>
          {pause ? <button className="btn-primary !w-auto !px-4 !py-2" disabled={busy} onClick={async () => { if (await save("pause", "DELETE", "/pause", undefined, "다시 질문을 받아요")) { setMessage(""); setReopenOn(""); } }} type="button">지금 다시 받기</button> : null}
        </div>
      </form>
    </Section>
  );
}

// ── 알림 ─────────────────────────────────────────────────────

function AlertCard({ settings }) {
  const rows = [
    ["새 질문을 슬랙으로 알리기", settings.slackReady, "새 질문, 이어 묻기, 마감 4시간 전과 마감이 지난 질문, 매일 아침 9시의 남은 질문 수를 #일성월심-질문 채널로 보내요."],
    ["답을 학생에게 알리기", settings.pushReady, "답을 보내면 학생의 아이폰·아이패드에 알림이 가요. 밤 11시부터 아침 8시까지는 아침 8시에 울려요. 안드로이드는 아직 알림이 가지 않아요."],
  ];
  return (
    <Section title="알림">
      <ul className="space-y-4">
        {rows.map(([title, ready, body]) => (
          <li key={title}>
            <p className="text-[15px] font-semibold text-slate-900">{title} <span className="ml-1">{ready ? <Badge tone="green">연결됨</Badge> : <Badge tone="red">연결 안 됨</Badge>}</span></p>
            <p className="mt-0.5 text-sm leading-relaxed text-slate-500">{body}{ready ? "" : " 지금은 알림이 가지 않으니 개발자에게 알려 주세요."}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

// ── 쉬는 날 ──────────────────────────────────────────────────

function OffDays({ settings, busy, save, errorAt }) {
  const { confirm } = useIlseongFeedback();
  const [day, setDay] = useState("");
  const [name, setName] = useState("");
  const last = settings.offDays.at(-1)?.day ?? null;
  const ending = !last || last < koreanDay(60);

  const add = async (event) => {
    event.preventDefault();
    if (await save("off", "POST", "/off-days", { day, name }, "쉬는 날을 넣었어요")) {
      setDay("");
      setName("");
    }
  };
  const remove = async (entry) => {
    const ok = await confirm({ title: "쉬는 날에서 뺄까요?", message: `${dayText(entry.day)} ${entry.name}\n\n빼면 이날도 답할 시간에 들어가요. 이미 온 질문의 답할 시각은 앞당기지 않아요.`, confirm: "빼기" });
    if (ok) await save("off", "DELETE", `/off-days/${entry.day}`, undefined, "쉬는 날에서 뺐어요");
  };

  return (
    <Section
      right={<span className="text-sm text-slate-500">앞으로 {settings.offDays.length}일</span>}
      sub="일요일과 여기 적은 날은 답할 시간 24시간에 넣지 않아요. 공휴일과 대체공휴일은 12월에 다음 해 것을 넣어 주세요."
      title="쉬는 날"
    >
      {ending ? <p className="mb-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">{last ? `${dayText(last)} 뒤의 쉬는 날이 없어요.` : "넣어 둔 쉬는 날이 없어요."} 다음 공휴일을 넣어 주세요.</p> : null}
      <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => void add(event)}>
        <Field className="w-[180px]" label="날짜"><input className={FIELD_CLASS} disabled={busy} min={koreanDay()} onChange={(event) => setDay(event.target.value)} required type="date" value={day} /></Field>
        <Field className="min-w-[160px] flex-1" label="이름"><input className={FIELD_CLASS} disabled={busy} maxLength={40} onChange={(event) => setName(event.target.value)} placeholder="예: 설날, 운영진 휴무" required value={name} /></Field>
        <button className="btn-secondary !px-4 !py-2.5" disabled={busy || !day || !name.trim()} type="submit">넣기</button>
      </form>
      <ErrorNote className="mt-3" error={errorAt("off")} />
      <ul className="mt-4 grid gap-x-8 sm:grid-cols-2">
        {settings.offDays.map((entry) => (
          <li className="flex items-center justify-between gap-3 border-b border-slate-100 py-2 text-sm" key={entry.day}>
            <span className="min-w-0"><span className="tabular-nums text-slate-900">{dayText(entry.day)}</span> <span className="text-slate-500">{entry.name}</span></span>
            <button aria-label={`${dayText(entry.day)} 빼기`} className="shrink-0 text-[13px] font-semibold text-slate-500 hover:text-rose-600" disabled={busy} onClick={() => void remove(entry)} type="button">빼기</button>
          </li>
        ))}
      </ul>
    </Section>
  );
}

// ── 자주 쓰는 답 ─────────────────────────────────────────────

function Templates({ settings, busy, save, errorAt }) {
  const { confirm } = useIlseongFeedback();
  const [editing, setEditing] = useState(null);
  const submit = async (event) => {
    event.preventDefault();
    const { id, title, body } = editing;
    if (await save("template", id ? "PUT" : "POST", `/templates${id ? `/${id}` : ""}`, { title, body }, "저장했어요")) setEditing(null);
  };
  const remove = async (template) => {
    const ok = await confirm({ title: "이 글을 지울까요?", message: template.title, confirm: "지우기", danger: true });
    if (ok) await save("template", "DELETE", `/templates/${template.id}`, undefined, "지웠어요");
  };
  const form = editing ? (
    <form className="space-y-3 rounded-xl bg-slate-50 p-4" onSubmit={(event) => void submit(event)}>
      <Field label="제목(운영진만 봐요)"><input autoFocus className={FIELD_CLASS} disabled={busy} maxLength={TEMPLATE_TITLE_MAX} onChange={(event) => setEditing({ ...editing, title: event.target.value })} value={editing.title} /></Field>
      <Field label="학생에게 갈 글"><textarea className={`${FIELD_CLASS} leading-relaxed`} disabled={busy} maxLength={TEMPLATE_BODY_MAX} onChange={(event) => setEditing({ ...editing, body: event.target.value })} rows={5} value={editing.body} /></Field>
      <ErrorNote error={errorAt("template")} />
      <div className="flex gap-2">
        <button className={`btn-primary !w-auto ${SMALL_BUTTON}`} disabled={busy || !editing.title.trim() || !editing.body.trim()} type="submit">{busy ? <BusyText>저장 중</BusyText> : "저장"}</button>
        <button className={`btn-secondary ${SMALL_BUTTON}`} disabled={busy} onClick={() => setEditing(null)} type="button">취소</button>
      </div>
    </form>
  ) : null;

  return (
    <Section
      right={<button className={`btn-secondary ${SMALL_BUTTON}`} disabled={busy} onClick={() => setEditing({ title: "", body: "" })} type="button">새로 만들기</button>}
      sub="답을 쓸 때 [자주 쓰는 답]에서 골라 넣어요. 넣은 뒤 고쳐서 보낼 수 있어요."
      title="자주 쓰는 답"
    >
      {!editing ? <ErrorNote className="mb-3" error={errorAt("template")} /> : null}
      {editing && !editing.id ? form : null}
      {settings.templates.length === 0 && !editing ? <EmptyNote>아직 없어요.</EmptyNote> : null}
      <ul className="divide-y divide-slate-100">
        {settings.templates.map((template) => (editing?.id === template.id ? <li className="py-3" key={template.id}>{form}</li> : (
          <li className="flex flex-wrap items-start gap-x-4 gap-y-2 py-3.5" key={template.id}>
            <div className="min-w-0 flex-1 basis-[16rem]">
              <p className="text-sm font-semibold text-slate-900">{template.title}</p>
              <p className="mt-0.5 whitespace-pre-line text-[13px] leading-relaxed text-slate-600">{template.body}</p>
            </div>
            <span className="flex gap-2">
              <button className={`btn-secondary ${SMALL_BUTTON}`} disabled={busy} onClick={() => setEditing({ ...template })} type="button">고치기</button>
              <button className={`btn-danger-weak ${SMALL_BUTTON}`} disabled={busy} onClick={() => void remove(template)} type="button">지우기</button>
            </span>
          </li>
        )))}
      </ul>
    </Section>
  );
}

// ── 막은 학생 ────────────────────────────────────────────────

function Blocks({ settings, busy, save, errorAt }) {
  return (
    <Disclosure defaultOpen={settings.blocks.length > 0} sub={settings.blocks.length > 0 ? `${settings.blocks.length}명` : "질문을 막은 학생이 없어요."} title="질문을 막은 학생">
      <ErrorNote className="mb-3" error={errorAt("block")} />
      {settings.blocks.length === 0 ? <p className="text-sm text-slate-500">장난이 되풀이되면 그 질문의 &lsquo;이 질문에 할 수 있는 다른 일&rsquo;에서 막을 수 있어요.</p> : null}
      <ul className="divide-y divide-slate-100">
        {settings.blocks.map((block) => (
          <li className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0" key={block.studentNo}>
            <p className="text-sm text-slate-800"><strong className="font-semibold">학생 {block.studentNo}</strong> · {formatDateTime(block.untilAt)}까지{block.reason ? ` · ${block.reason}` : ""}</p>
            <button className={`btn-secondary ${SMALL_BUTTON}`} disabled={busy} onClick={() => void save("block", "DELETE", `/blocks/${block.studentNo}`, undefined, "막은 것을 풀었어요")} type="button">풀기</button>
          </li>
        ))}
      </ul>
    </Disclosure>
  );
}
