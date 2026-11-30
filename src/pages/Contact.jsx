import { useState } from "react";
import { Link } from "react-router-dom";
import { Mail, Clock3, CircleAlert, CircleCheck } from "lucide-react";
import "../styles/pages.css";

const EMAIL = "team@groupfit.example";
const KINDS = ["서비스 이용 문의", "강좌 개설 요청", "데이터 오류 신고", "단체 수강 상담", "기타"];

export default function Contact() {
  const [f, setF] = useState({ name: "", email: "", kind: KINDS[0], body: "" });
  const [err, setErr] = useState({});
  const [done, setDone] = useState(false);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); if (err[k]) setErr({ ...err, [k]: "" }); };

  const submit = (e) => {
    e.preventDefault();
    const n = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) n.email = "답변 받을 이메일 주소를 정확히 적어 주세요.";
    if (f.body.trim().length < 10) n.body = "내용을 10자 이상 적어 주세요.";
    setErr(n);
    if (Object.keys(n).length) { document.getElementById(n.email ? "c-email" : "c-body")?.focus(); return; }
    setDone(true);
  };
  const mailto = `mailto:${EMAIL}?subject=${encodeURIComponent(`[그룹핏] ${f.kind}`)}&body=${encodeURIComponent(`이름: ${f.name || "-"}\n답변 받을 이메일: ${f.email}\n\n${f.body}`)}`;

  return (
    <div className="page">
      <div className="page-head">
        <div className="wrap">
          <nav className="crumb" aria-label="현재 위치"><Link to="/">홈</Link><span aria-hidden="true">›</span><span>문의</span></nav>
          <h1>문의하기</h1>
          <p>서비스 이용, 강좌 개설 요청, 데이터 오류 모두 받아요. 답변은 적어 주신 이메일로 보내 드립니다.</p>
        </div>
      </div>

      <div className="wrap contact">
        <form className="form" onSubmit={submit} noValidate>
          {done ? (
            <div className="sent" role="status">
              <CircleCheck size={28} aria-hidden="true" />
              <h2>내용을 확인했어요</h2>
              <p>아직 이 페이지에서 바로 보내는 기능은 연결 중이에요. 아래 버튼을 누르면 작성한 내용이 담긴 메일 창이 열려요.</p>
              <div className="sent__actions">
                <a className="btn" href={mailto}><Mail size={18} aria-hidden="true" /> 메일 앱으로 보내기</a>
                <button type="button" className="btn btn--sub" onClick={() => setDone(false)}>내용 고치기</button>
              </div>
            </div>
          ) : (
            <>
              <div className="form__row">
                <label htmlFor="c-name">이름 <span className="opt">선택</span></label>
                <input id="c-name" type="text" autoComplete="name" value={f.name} onChange={set("name")} />
              </div>
              <div className="form__row">
                <label htmlFor="c-email">답변 받을 이메일 <span className="req">필수</span></label>
                <input id="c-email" type="email" autoComplete="email" inputMode="email" value={f.email} onChange={set("email")}
                  aria-invalid={!!err.email} aria-describedby={err.email ? "e-email" : undefined} />
                {err.email && <p className="form__err" id="e-email"><CircleAlert size={16} aria-hidden="true" />{err.email}</p>}
              </div>
              <div className="form__row">
                <label htmlFor="c-kind">문의 종류</label>
                <select id="c-kind" value={f.kind} onChange={set("kind")}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select>
              </div>
              <div className="form__row">
                <label htmlFor="c-body">내용 <span className="req">필수</span></label>
                <textarea id="c-body" rows={7} value={f.body} onChange={set("body")} placeholder="예: 토요일 오전에 어르신 대상 아쿠아로빅 강좌가 더 있으면 좋겠어요."
                  aria-invalid={!!err.body} aria-describedby={err.body ? "e-body" : undefined} />
                {err.body && <p className="form__err" id="e-body"><CircleAlert size={16} aria-hidden="true" />{err.body}</p>}
              </div>
              <button type="submit" className="btn form__submit">문의 내용 확인하기</button>
            </>
          )}
        </form>

        <aside className="contact__side" aria-label="문의 안내">
          <div className="side-item"><Mail size={20} aria-hidden="true" /><div><strong>이메일</strong><p>{EMAIL}</p></div></div>
          <div className="side-item"><Clock3 size={20} aria-hidden="true" /><div><strong>답변 방법</strong><p>적어 주신 이메일로 답변을 보내 드려요.</p></div></div>
          <p className="side-note">강좌 신청·환불은 각 센터에서 처리해요. 추천 결과의 '강좌 페이지로 이동'에서 센터로 연결됩니다. 먼저 <Link className="text-link" to="/">자주 묻는 질문</Link>도 확인해 보세요.</p>
        </aside>
      </div>
    </div>
  );
}
