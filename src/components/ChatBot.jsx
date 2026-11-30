import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { X, ExternalLink, ChevronRight, ChevronLeft } from "lucide-react";
import otter from "../assets/otter.webp";
import { answer, SUGGESTIONS } from "../lib/chatbot.js";
import "../styles/chatbot.css";

const TOPICS = [
  ["가족이 같은 시간에 운동하려면?", "이용 방법"],
  ["수강 신청은 어떻게 해?", "신청"],
  ["단체(학교·복지관)도 쓸 수 있어?", "단체 수강"],
  ["어떤 종목이 있어?", "센터·종목"],
  ["입력한 정보가 저장돼?", "개인정보"],
];

/* 스크롤하면 살짝 늦게 따라오며 흔들리는 효과 (스프링) */
function useScrollFollow(ref) {
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let lastY = window.scrollY, y = 0, v = 0, raf = 0, idle = 0;
    const tick = () => {
      // 스프링: 목표 0 으로 돌아오기
      v += -y * 0.12; v *= 0.78; y += v;
      el.style.setProperty("--fy", `${y.toFixed(2)}px`);
      el.style.setProperty("--fr", `${Math.max(-12, Math.min(12, v * 1.4)).toFixed(2)}deg`);
      if (Math.abs(y) > 0.05 || Math.abs(v) > 0.05) raf = requestAnimationFrame(tick);
      else { raf = 0; el.style.setProperty("--fy", "0px"); el.style.setProperty("--fr", "0deg"); }
    };
    const onScroll = () => {
      const d = window.scrollY - lastY; lastY = window.scrollY;
      y = Math.max(-28, Math.min(28, y + d * 0.35)); // 스크롤 방향으로 끌려갔다가
      el.classList.add("is-moving");
      clearTimeout(idle); idle = setTimeout(() => el.classList.remove("is-moving"), 260);
      if (!raf) raf = requestAnimationFrame(tick);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); clearTimeout(idle); };
  }, [ref]);
}

function Bubble({ m, onChip, onNav }) {
  return (
    <li className={`cb-msg cb-msg--${m.from}`}>
      {m.from === "bot" && <span className="cb-msg__who"><img src={otter} alt="" />수달</span>}
      <div className="cb-msg__body">
        <p className="cb-msg__text">{m.text}</p>
        {m.cards?.length > 0 && (
          <ul className="cb-cards">
            {m.cards.map((c, i) => (
              <li key={i} className="cb-card">
                <strong>{c.title}</strong>
                {c.lines.map((l) => <span key={l}>{l}</span>)}
                <div className="cb-card__foot">
                  <b>월 {c.price}</b>
                  <a href={c.link} target="_blank" rel="noreferrer">센터에서 보기<ExternalLink size={12} aria-hidden="true" /></a>
                </div>
              </li>
            ))}
          </ul>
        )}
        {(m.link || m.ext) && (
          <div className="cb-links">
            {m.link && <Link to={m.link[0]} onClick={onNav}>{m.link[1]} →</Link>}
            {m.ext && <a href={m.ext[0]} target="_blank" rel="noreferrer">{m.ext[1]}<ExternalLink size={12} aria-hidden="true" /></a>}
          </div>
        )}
        {m.chips && (
          <div className="cb-chips">
            {m.chips.map((c) => <button key={c} type="button" onClick={() => onChip(c)}>{c}</button>)}
          </div>
        )}
      </div>
    </li>
  );
}

export default function ChatBot() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [hint, setHint] = useState(false);
  const ctx = useRef({});
  const fab = useRef(null);
  const log = useRef(null);
  const field = useRef(null);
  const { pathname } = useLocation();
  useScrollFollow(fab);

  useEffect(() => {
    const t = setTimeout(() => setHint(true), 1500);
    const u = setTimeout(() => setHint(false), 2600);
    return () => { clearTimeout(t); clearTimeout(u); };
  }, []);
  useEffect(() => { if (open) { setHint(false); setTimeout(() => field.current?.focus(), 50); } }, [open]);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight, behavior: "smooth" }); }, [msgs, typing]);
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => { setOpen(false); }, [pathname]);

  const ask = (text) => {
    const q = text.trim();
    if (!q || typing) return;
    setMsgs((m) => [...m.map((x) => ({ ...x, chips: undefined })), { from: "me", text: q }]);
    setInput("");
    setTyping(true);
    setTimeout(() => {
      const r = answer(q, ctx.current);
      ctx.current = r.ctx || {};
      setMsgs((m) => [...m, { from: "bot", ...r }]);
      setTyping(false);
    }, 420);
  };

  return (
    <div className={`cb${open ? " is-open" : ""}`}>
      {open && (
        <section className="cb-panel" role="dialog" aria-label="그룹핏 도우미 수달">
          <header className="cb-head">
            {msgs.length > 0 ? (
              <button type="button" className="cb-icon" onClick={() => { setMsgs([]); ctx.current = {}; }} aria-label="처음으로"><ChevronLeft size={20} /></button>
            ) : <img src={otter} alt="" />}
            <div><strong>그룹핏 도움말</strong><span>강좌 찾기와 이용 방법을 안내해요</span></div>
            <button type="button" className="cb-icon" onClick={() => setOpen(false)} aria-label="대화창 닫기"><X size={20} /></button>
          </header>
          <ol className="cb-log" ref={log} aria-live="polite">
            {msgs.length === 0 && (
              <li className="cb-home">
                <p className="cb-home__hi">무엇을 도와드릴까요?</p>
                <p className="cb-home__sub">센터, 요일, 시간대, 나이, 종목을 적으면 맞는 강좌를 바로 찾아 드려요.</p>
                <p className="cb-home__label">자주 묻는 질문</p>
                <ul className="cb-topics">
                  {TOPICS.map(([q, tag]) => (
                    <li key={q}><button type="button" onClick={() => ask(q)}><span><em>{tag}</em>{q}</span><ChevronRight size={16} aria-hidden="true" /></button></li>
                  ))}
                </ul>
                <p className="cb-home__label">이렇게 물어볼 수 있어요</p>
                <div className="cb-chips">
                  {SUGGESTIONS.slice(0, 3).map((c) => <button key={c} type="button" onClick={() => ask(c)}>{c}</button>)}
                </div>
              </li>
            )}
            {msgs.map((m, i) => <Bubble key={i} m={m} onChip={ask} onNav={() => setOpen(false)} />)}
            {typing && <li className="cb-msg cb-msg--bot cb-wait">찾는 중…</li>}
          </ol>
          <form className="cb-form" onSubmit={(e) => { e.preventDefault(); ask(input); }}>
            <label className="sr-only" htmlFor="cb-input">질문 입력</label>
            <input id="cb-input" ref={field} value={input} onChange={(e) => setInput(e.target.value)} placeholder="예: 주말 오전 일산 어린이 수영" autoComplete="off" />
            <button type="submit" disabled={!input.trim() || typing}>보내기</button>
          </form>
          <p className="cb-note">공공데이터 기준 안내예요. 신청 전 센터에서 한 번 더 확인해 주세요.</p>
        </section>
      )}

      <div className="cb-fab" ref={fab} hidden={open}>
        <button type="button" className="cb-fab__btn" onClick={() => setOpen(true)} aria-label="도움말 열기 — 강좌 찾기·이용 안내">
          <span className={`cb-fab__label${hint ? " is-hint" : ""}`}>
            <strong>궁금한 점 물어보기</strong>
            <span>강좌 찾기 · 이용 안내</span>
          </span>
          <img src={otter} alt="" width="76" height="76" />
        </button>
      </div>
    </div>
  );
}
