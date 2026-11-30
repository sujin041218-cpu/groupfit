import { useState } from "react";
import { Link } from "react-router-dom";
import { MessageSquare, Building2, CircleAlert, CircleCheck } from "lucide-react";
import "../styles/pages.css";

// 공모전 출품작이라 별도 이메일 창구 없이, 서비스 의견은 공개 저장소의 이슈로 받습니다.
const ISSUES = "https://github.com/sujin041218-cpu/groupfit/issues";
const VOC = "https://www.ksponco.or.kr/customQna/list?mid=a10202030000";
const KINDS = ["서비스 이용 문의", "강좌 개설 요청", "데이터 오류 신고", "단체 수강 상담", "기타"];

export default function Contact() {
  const [f, setF] = useState({ kind: KINDS[0], body: "" });
  const [err, setErr] = useState({});
  const [done, setDone] = useState(false);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); if (err[k]) setErr({ ...err, [k]: "" }); };

  const submit = (e) => {
    e.preventDefault();
    const n = {};
    if (f.body.trim().length < 10) n.body = "내용을 10자 이상 적어 주세요.";
    setErr(n);
    if (Object.keys(n).length) { document.getElementById("c-body")?.focus(); return; }
    setDone(true);
  };
  const issueUrl = `${ISSUES}/new?title=${encodeURIComponent(`[${f.kind}] ${f.body.trim().slice(0, 30)}`)}&body=${encodeURIComponent(f.body.trim())}`;

  return (
    <div className="page">
      <div className="page-head">
        <div className="wrap">
          <nav className="crumb" aria-label="현재 위치"><Link to="/">홈</Link><span aria-hidden="true">›</span><span>문의</span></nav>
          <h1>문의하기</h1>
          <p>서비스 이용, 강좌 개설 요청, 데이터 오류 의견을 받아요. 그룹핏은 공모전 출품작이라 의견은 공개 게시판(깃허브)에 남겨 주시면 확인합니다.</p>
        </div>
      </div>

      <div className="wrap contact">
        <form className="form" onSubmit={submit} noValidate>
          {done ? (
            <div className="sent" role="status">
              <CircleCheck size={28} aria-hidden="true" />
              <h2>내용을 확인했어요</h2>
              <p>아래 버튼을 누르면 작성한 내용이 담긴 의견 게시판(깃허브 이슈)이 열려요. 깃허브 계정으로 로그인한 뒤 [Submit]을 누르면 등록됩니다. 공개 게시판이니 이름·연락처 같은 개인정보는 적지 마세요.</p>
              <div className="sent__actions">
                <a className="btn" href={issueUrl} target="_blank" rel="noopener noreferrer"><MessageSquare size={18} aria-hidden="true" /> 의견 게시판에 올리기</a>
                <button type="button" className="btn btn--sub" onClick={() => setDone(false)}>내용 고치기</button>
              </div>
            </div>
          ) : (
            <>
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
          <div className="side-item"><MessageSquare size={20} aria-hidden="true" /><div><strong>그룹핏 의견</strong><p><a className="text-link" href={ISSUES} target="_blank" rel="noopener noreferrer">의견 게시판(깃허브 이슈)</a>에 남겨 주세요.</p></div></div>
          <div className="side-item"><Building2 size={20} aria-hidden="true" /><div><strong>센터·강좌 문의</strong><p>강좌 신청·환불·시설 문의는 한국체육산업개발 <a className="text-link" href={VOC} target="_blank" rel="noopener noreferrer">고객의 소리</a>로 해 주세요.</p></div></div>
          <p className="side-note">강좌 신청은 추천 결과의 [신청] 버튼에서 한국체육산업개발 온라인 수강신청으로 연결됩니다.</p>
        </aside>
      </div>
    </div>
  );
}
