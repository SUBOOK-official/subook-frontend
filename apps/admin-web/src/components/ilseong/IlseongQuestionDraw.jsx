import { useCallback, useEffect, useRef, useState } from "react";
import AdminDialog from "../AdminDialog";
import { BusyText } from "../Loading";
import { fitLongSide, rotateStrokes } from "../../lib/ilseongQuestions";
import { loadPicture, onWhite, toSmallJpeg } from "../../lib/ilseongQuestionImage";
import { ErrorNote, LoadingNote, SMALL_BUTTON, useIlseongFeedback } from "./IlseongUi";

// 그림 위에 쓰기 — 학생의 그림, 교재의 쪽, 빈 종이 위에 펜으로 써서 답에 붙인다. 수식은 이렇게 손으로 써서 보낸다.
// 마우스, 손가락, 펜으로 쓴다. 펜을 한 번 쓰면 그 뒤로는 손가락(손바닥)이 닿아도 그어지지 않는다.

const LONG_SIDE = 2000;
const BLANK = { width: 1400, height: 1050 };
const COLORS = [
  { value: "#e42939", label: "빨강" },
  { value: "#1b64da", label: "파랑" },
  { value: "#191f28", label: "검정" },
];
// 선 굵기: 그림의 긴 쪽을 1,000으로 본 값
const WIDTHS = [
  { value: 3.2, label: "가늘게" },
  { value: 7, label: "굵게" },
];

const middle = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** 선의 from번째 점부터 이어 그린다. 점과 점의 가운데를 곡선으로 이어 부드럽게 한다. */
function drawStroke(context, stroke, unit, from = 0) {
  const { points } = stroke;
  context.strokeStyle = stroke.color;
  context.fillStyle = stroke.color;
  context.lineCap = "round";
  context.lineJoin = "round";
  if (points.length === 1) {
    context.beginPath();
    context.arc(points[0][0], points[0][1], (stroke.width * unit) / 2, 0, Math.PI * 2);
    context.fill();
    return;
  }
  for (let i = Math.max(1, from); i < points.length; i += 1) {
    const start = i > 1 ? middle(points[i - 2], points[i - 1]) : points[0];
    const end = i === points.length - 1 ? points[i] : middle(points[i - 1], points[i]);
    context.lineWidth = stroke.width * unit * points[i][2];
    context.beginPath();
    context.moveTo(start[0], start[1]);
    context.quadraticCurveTo(points[i - 1][0], points[i - 1][1], end[0], end[1]);
    context.stroke();
  }
}

/**
 * @param source  { url, title } 그림 위에 쓰기, { blank: true, title } 빈 종이, null이면 닫혀 있다
 * @param onDone  (jpeg) => Promise — 다 쓴 그림을 답에 붙인다
 */
export default function DrawDialog({ source, onDone, onClose }) {
  const { confirm } = useIlseongFeedback();
  const [base, setBase] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [color, setColor] = useState(COLORS[0].value);
  const [width, setWidth] = useState(WIDTHS[0].value);
  const [moving, setMoving] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [strokes, setStrokes] = useState([]);
  const board = useRef(null);
  const current = useRef(null);
  const penSeen = useRef(false);

  useEffect(() => {
    setBase(null);
    setError(null);
    setStrokes([]);
    setMoving(false);
    setZoom(1);
    current.current = null;
    if (!source) return undefined;
    let alive = true;
    (async () => {
      try {
        if (source.blank) {
          const paper = document.createElement("canvas");
          paper.width = BLANK.width;
          paper.height = BLANK.height;
          setBase(onWhite(paper, BLANK));
          return;
        }
        const bitmap = await loadPicture(source.url);
        if (alive) setBase(onWhite(bitmap, fitLongSide(bitmap.width, bitmap.height, LONG_SIDE)));
        bitmap.close?.();
      } catch (loadError) {
        if (alive) setError(loadError);
      }
    })();
    return () => {
      alive = false;
    };
  }, [source]);

  const unit = base ? Math.max(base.width, base.height) / 1000 : 1;

  const repaint = useCallback((list) => {
    const canvas = board.current;
    if (!canvas || !base) return;
    const context = canvas.getContext("2d");
    context.drawImage(base, 0, 0);
    list.forEach((stroke) => drawStroke(context, stroke, unit));
  }, [base, unit]);

  useEffect(() => {
    repaint(strokes);
    // 선을 그을 때마다 다시 그리지 않는다: 긋는 동안은 이어서만 그리고, 되돌리기·돌리기 때 모두 다시 그린다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base]);

  const pointOf = (event) => {
    const canvas = board.current;
    const rect = canvas.getBoundingClientRect();
    const pressure = event.pointerType === "pen" && event.pressure > 0 ? 0.5 + event.pressure : 1;
    return [((event.clientX - rect.left) / rect.width) * canvas.width, ((event.clientY - rect.top) / rect.height) * canvas.height, pressure];
  };

  const down = (event) => {
    if (moving || busy || current.current || event.button > 0) return;
    if (event.pointerType === "pen") penSeen.current = true;
    if (event.pointerType === "touch" && penSeen.current) return;
    event.preventDefault();
    board.current.setPointerCapture?.(event.pointerId);
    current.current = { id: event.pointerId, stroke: { color, width, points: [pointOf(event)] } };
    drawStroke(board.current.getContext("2d"), current.current.stroke, unit);
  };

  const move = (event) => {
    const active = current.current;
    if (!active || active.id !== event.pointerId) return;
    const events = event.nativeEvent.getCoalescedEvents?.() ?? [];
    const from = active.stroke.points.length;
    (events.length > 0 ? events : [event]).forEach((entry) => {
      const point = pointOf(entry);
      const last = active.stroke.points.at(-1);
      if (Math.hypot(point[0] - last[0], point[1] - last[1]) >= unit * 0.8) active.stroke.points.push(point);
    });
    if (active.stroke.points.length > from) drawStroke(board.current.getContext("2d"), active.stroke, unit, from);
  };

  const up = (event) => {
    const active = current.current;
    if (!active || active.id !== event.pointerId) return;
    current.current = null;
    setStrokes((list) => [...list, active.stroke]);
  };

  const undo = () => {
    const next = strokes.slice(0, -1);
    setStrokes(next);
    repaint(next);
  };

  const rotate = () => {
    const turned = document.createElement("canvas");
    turned.width = base.height;
    turned.height = base.width;
    const context = turned.getContext("2d");
    context.translate(turned.width, 0);
    context.rotate(Math.PI / 2);
    context.drawImage(base, 0, 0);
    setStrokes((list) => rotateStrokes(list, base.height));
    setBase(turned);
  };

  const finish = async () => {
    setBusy(true);
    setError(null);
    try {
      await onDone(await toSmallJpeg(board.current));
    } catch (doneError) {
      setError(doneError);
    } finally {
      setBusy(false);
    }
  };

  const close = async () => {
    if (busy) return;
    if (strokes.length > 0) {
      const ok = await confirm({ title: "쓴 것을 버릴까요?", message: "답에 붙이지 않은 그림은 사라져요.", confirm: "버리기", cancel: "계속 쓰기", danger: true });
      if (!ok) return;
    }
    onClose();
  };

  const choice = (active) => `${SMALL_BUTTON} rounded-lg font-semibold transition-colors ${active ? "bg-white text-slate-900 shadow" : "text-slate-500 hover:text-slate-800"}`;

  return (
    <AdminDialog
      busy={busy}
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button className="btn-secondary !px-4 !py-2" disabled={busy} onClick={() => void close()} type="button">취소</button>
          <button className="btn-primary !w-auto !px-4 !py-2" disabled={busy || !base} onClick={() => void finish()} type="button">{busy ? <BusyText>붙이는 중</BusyText> : "답에 붙이기"}</button>
        </div>
      }
      onClose={() => void close()}
      open={Boolean(source)}
      size="max-w-6xl"
      title={source?.title ? `${source.title} 위에 쓰기` : "그림 위에 쓰기"}
    >
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 border-b border-slate-100 bg-white px-4 py-2.5">
        <div aria-label="펜 색" className="flex items-center gap-1.5" role="group">
          {COLORS.map((entry) => (
            <button
              aria-label={entry.label}
              aria-pressed={!moving && color === entry.value}
              className={`flex h-9 w-9 items-center justify-center rounded-full border-2 ${!moving && color === entry.value ? "border-slate-900" : "border-transparent hover:border-slate-300"}`}
              key={entry.value}
              onClick={() => { setColor(entry.value); setMoving(false); }}
              type="button"
            >
              <span className="block h-5 w-5 rounded-full" style={{ background: entry.value }} />
            </button>
          ))}
        </div>
        <div aria-label="펜 굵기" className="inline-flex gap-1 rounded-xl bg-slate-100 p-1" role="group">
          {WIDTHS.map((entry) => (
            <button aria-pressed={width === entry.value} className={choice(width === entry.value)} key={entry.value} onClick={() => { setWidth(entry.value); setMoving(false); }} type="button">{entry.label}</button>
          ))}
        </div>
        <button className={`btn-secondary ${SMALL_BUTTON}`} disabled={strokes.length === 0} onClick={undo} type="button">되돌리기</button>
        <button className={`btn-secondary ${SMALL_BUTTON}`} disabled={!base} onClick={rotate} type="button">돌리기</button>
        <div aria-label="그림 크기" className="ml-auto inline-flex gap-1 rounded-xl bg-slate-100 p-1" role="group">
          {[[1, "맞춤"], [1.8, "크게"]].map(([value, label]) => (
            <button aria-pressed={zoom === value} className={choice(zoom === value)} key={value} onClick={() => { setZoom(value); if (value === 1) setMoving(false); }} type="button">{label}</button>
          ))}
          {zoom > 1 ? <button aria-pressed={moving} className={choice(moving)} onClick={() => setMoving((value) => !value)} type="button">옮기기</button> : null}
        </div>
      </div>
      <div className="px-4 pt-3 empty:hidden"><ErrorNote error={error} /></div>
      <div className="overflow-auto bg-slate-100 p-3" style={{ maxHeight: "66vh" }}>
        {!base && !error ? <LoadingNote /> : null}
        {base ? (
          <canvas
            aria-label="쓰는 곳"
            className={`mx-auto block bg-white shadow ${moving ? "cursor-grab" : "cursor-crosshair"}`}
            height={base.height}
            onPointerCancel={up}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            ref={board}
            style={{ aspectRatio: `${base.width} / ${base.height}`, width: `min(${100 * zoom}%, ${((62 * base.width) / base.height) * zoom}vh)`, maxWidth: "none", touchAction: moving ? "auto" : "none" }}
            width={base.width}
          />
        ) : null}
      </div>
    </AdminDialog>
  );
}
