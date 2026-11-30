import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, Link } from "react-router-dom";
import { CENTERS, COURSES, MONTHS, descOf } from "../data/courses.js";
import {
  DAYS, SLOTS, GROUP_TYPES, MODES, TYPES, LEVELS, BUNDLES, SORTS, suggest,
  recommend, finalize, flexStart, toMin, toTime, won, num, windows, nameOf,
  sportsFor, courseNamesFor, walkMinutes,
} from "../lib/recommend.js";
import { recordDemand } from "../lib/requests.js";
import { shareUrl, decodeState } from "../lib/share.js";
import { rosterRows, downloadCSV } from "../lib/export.js";
import { applyUrl, isSmall, SMALL_CAP } from "../lib/apply.js";
import { EMBED } from "../lib/embed.js";
import { loadRawRows } from "../lib/raw.js";
import "../styles/service.css";

let uid = 0;
const newMember = (p = {}) => ({
  id: ++uid, name: "", gender: "", age: "", sports: [], courses: [], exclude: [],
  level: "", withUnlabeled: false, priceMin: "", priceMax: "", type: "", bundle: "", ...p,
});
const initialMembers = () => [
  newMember({ name: "엄마", gender: "여", age: "40", sports: ["수영", "요가", "필라테스"], level: "초급" }),
  newMember({ name: "아이", gender: "남", age: "10", sports: ["수영", "농구", "트램폴린"] }),
  newMember({ name: "할머니", gender: "여", age: "68", sports: ["수영", "아쿠아로빅"] }),
];
const DEFAULTS = { center: "olympic", days: ["화"], slots: ["pm"], groupType: "가족", mode: "each", align: "same" };
const SLOT_TEXT = { dawn: "06~09시", am: "09~12시", noon: "12~15시", pm: "15~18시", eve: "18~22시" };
const ALIGN_LABEL = { same: "동시 수강", chain: "연속 수강" };
const levelText = (c) => (c.levels?.length ? c.level : c.levelKind === "unknown" ? "미표기" : "구분 없음");
const ageText = (c) => (!c.ageKnown ? "정보 없음(성인 간주)" : c.maxAge >= 99 ? `${c.minAge}세 이상` : `${c.minAge}~${c.maxAge}세`);
const fmt = (n) => n.toLocaleString("ko-KR");

/* ---------- 접었다 펼 수 있는 검색 조건 항목 ---------- */
function Fold({ title, value, children, all, defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen);
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } setOpen(all); }, [all]);
  return (
    <div className={`fold${open ? " is-open" : ""}`}>
      <button type="button" className="fold__head" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span className="fold__title">{title}</span>
        {!open && <span className="fold__val">{value}</span>}
        <span className="fold-ico" aria-hidden="true">{open ? "▲" : "▼"}</span>
      </button>
      {open && <div className="fold__body">{children}</div>}
    </div>
  );
}

/* ---------- 구성원 (표의 한 행 + 조건 행) ---------- */
function MemberRows({ m, idx, state, update, remove, canRemove, err }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [courseQ, setCourseQ] = useState("");
  const [exQ, setExQ] = useState("");
  const sports = useMemo(() => [...new Set([...sportsFor(state.center, m), ...m.sports])], [state.center, m]);
  const names = useMemo(() => courseNamesFor(state.center, m), [state.center, m]);
  const shown = q ? sports.filter((s) => s.includes(q.trim())) : sports;
  const toggle = (key, v) => update({ [key]: m[key].includes(v) ? m[key].filter((x) => x !== v) : [...m[key], v] });
  const addFrom = (key, list, v, set) => {
    if (list.includes(v) && !m[key].includes(v)) { update({ [key]: [...m[key], v] }); set(""); } else set(v);
  };
  const extra = [m.level && `레벨 ${m.level}${m.withUnlabeled ? "(미표기 포함)" : ""}`, m.type, m.exclude.length ? `제외 ${m.exclude.join("·")}` : "",
    (m.priceMin || m.priceMax) ? `${m.priceMin ? won(Number(m.priceMin)) : ""}~${m.priceMax ? won(Number(m.priceMax)) : ""}` : ""].filter(Boolean);

  return (
    <>
      <tr className={`mrow${open ? " is-open" : ""}`}>
        <td className="c-no">{idx + 1}</td>
        <td data-th="이름"><input className="inp inp--name" value={m.name} placeholder={`구성원${idx + 1}`} maxLength={12} aria-label={`${idx + 1}번 이름`} onChange={(e) => update({ name: e.target.value })} /></td>
        <td data-th="성별" className={err.gender ? "has-err" : ""}>
          <span className="radios" role="radiogroup" aria-label="성별 (필수)">
            {["여", "남"].map((g) => (
              <label key={g}><input type="radio" name={`g-${m.id}`} checked={m.gender === g} onChange={() => update({ gender: g })} /> {g}</label>
            ))}
          </span>
        </td>
        <td data-th="나이" className={err.age ? "has-err" : ""}>
          <span className="unit"><input className="inp inp--age" type="number" min="1" max="110" inputMode="numeric" value={m.age} aria-label="나이 (필수)" onChange={(e) => update({ age: e.target.value })} /> 세</span>
        </td>
        {state.mode === "bundle" && (
          <td data-th="묶음">
            <select className="inp" value={m.bundle} onChange={(e) => update({ bundle: e.target.value })} aria-label="묶음">
              <option value="">개별</option>{BUNDLES.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </td>
        )}
        <td data-th="희망 종목" className="c-pref">
          {[...m.sports, ...m.courses].join(", ") || <span className="dim">전체</span>}
          {extra.length > 0 && <span className="dim block">{extra.join(" / ")}</span>}
        </td>
        <td className="c-act">
          <button type="button" className="b-sm" aria-expanded={open} onClick={() => setOpen((v) => !v)}>조건설정</button>
          {canRemove && <button type="button" className="b-sm b-sm--del" onClick={remove} aria-label={`${nameOf(state, m)} 삭제`}>삭제</button>}
        </td>
      </tr>
      {(err.gender || err.age) && (
        <tr className="mrow-err"><td colSpan={8} role="alert">{idx + 1}번 구성원의 {err.gender && err.age ? "성별과 나이" : err.gender ? "성별" : "나이"}를 입력하십시오.</td></tr>
      )}
      {open && (
        <tr className="mrow-sub">
          <td colSpan={8}>
            <table className="ftbl">
              <tbody>
                <tr>
                  <th scope="row">희망 종목</th>
                  <td>
                    {sports.length > 8 && <input className="inp inp--search" type="search" placeholder="종목명 검색" value={q} onChange={(e) => setQ(e.target.value)} aria-label="종목 검색" />}
                    <div className="chk-grid">
                      {shown.length ? shown.map((s) => (
                        <label key={s}><input type="checkbox" checked={m.sports.includes(s)} onChange={() => toggle("sports", s)} /> {s}</label>
                      )) : <span className="dim">{sports.length ? "검색 결과가 없습니다." : "나이를 먼저 입력하십시오."}</span>}
                    </div>
                  </td>
                </tr>
                <tr>
                  <th scope="row">제외 종목</th>
                  <td>
                    <input className="inp inp--search" list={`ex-${m.id}`} placeholder="종목명 입력" value={exQ} onChange={(e) => addFrom("exclude", sports, e.target.value, setExQ)} aria-label="제외 종목" />
                    <datalist id={`ex-${m.id}`}>{sports.map((n) => <option key={n} value={n} />)}</datalist>
                    {m.exclude.map((n) => <span key={n} className="chip">{n}<button type="button" onClick={() => toggle("exclude", n)} aria-label={`${n} 제외 해제`}>×</button></span>)}
                  </td>
                </tr>
                <tr>
                  <th scope="row">희망 강좌명</th>
                  <td>
                    <input className="inp inp--wide" list={`names-${m.id}`} placeholder="강좌명 일부 입력" value={courseQ} onChange={(e) => addFrom("courses", names, e.target.value, setCourseQ)} aria-label="희망 강좌명" />
                    <datalist id={`names-${m.id}`}>{names.map((n) => <option key={n} value={n} />)}</datalist>
                    {m.courses.map((n) => <span key={n} className="chip">{n}<button type="button" onClick={() => toggle("courses", n)} aria-label={`${n} 빼기`}>×</button></span>)}
                  </td>
                </tr>
                <tr>
                  <th scope="row">레벨 / 강습 유형</th>
                  <td className="inline">
                    <select className="inp" value={m.level} onChange={(e) => update({ level: e.target.value })} aria-label="레벨">
                      <option value="">레벨 전체</option>{LEVELS.map((l) => <option key={l}>{l}</option>)}
                    </select>
                    {m.level && (
                      <label className="chk" title="같은 종목에 레벨별 반이 있는데 이 강좌만 레벨이 적혀 있지 않은 경우입니다. 요가처럼 레벨 구분이 없는 종목은 항상 포함됩니다.">
                        <input type="checkbox" checked={!!m.withUnlabeled} onChange={(e) => update({ withUnlabeled: e.target.checked })} /> 레벨 미표기 강좌 포함
                      </label>
                    )}
                    <select className="inp" value={m.type} onChange={(e) => update({ type: e.target.value })} aria-label="강습 유형">
                      <option value="">유형 전체</option>{TYPES.map((t) => <option key={t}>{t}</option>)}
                    </select>
                  </td>
                </tr>
                <tr>
                  <th scope="row">월 수강료</th>
                  <td className="inline">
                    <input className="inp inp--won" type="number" min="0" step="10000" inputMode="numeric" value={m.priceMin} onChange={(e) => update({ priceMin: e.target.value })} aria-label="수강료 최소" /> 원 ~
                    <input className="inp inp--won" type="number" min="0" step="10000" inputMode="numeric" value={m.priceMax} onChange={(e) => update({ priceMax: e.target.value })} aria-label="수강료 최대" /> 원
                  </td>
                </tr>
              </tbody>
            </table>
          </td>
        </tr>
      )}
    </>
  );
}

/* ---------- 원본 데이터 (공공데이터 원문 행 전체) ---------- */
function Evidence({ c }) {
  const [row, setRow] = useState(null);
  const [fail, setFail] = useState(false);
  useEffect(() => { loadRawRows().then((all) => setRow(all[c.rawKey] || null)).catch(() => setFail(true)); }, [c.rawKey]);
  const d = descOf(c);
  return (
    <div className="evi">
      <table className="vtbl">
        <caption>추천 근거</caption>
        <tbody>
          <tr><th scope="row">대상 나이</th><td>{ageText(c)} <span className="dim">— {c.ageBasis}</span></td></tr>
          <tr><th scope="row">레벨</th><td>{levelText(c)} <span className="dim">— {c.levelBasis}</span></td></tr>
          <tr><th scope="row">정원</th><td>{c.cap}명 <span className="dim">— 강좌 전체 정원(잔여석 아님)</span></td></tr>
          {c.freeNote && <tr><th scope="row">비고</th><td>{c.freeNote} <span className="dim">— 해당 요일은 강습이 아니므로 추천 요일에서 제외</span></td></tr>}
          {d && <tr><th scope="row">종목 안내</th><td>{d.text.length > 180 ? `${d.text.slice(0, 180)}…` : d.text}</td></tr>}
        </tbody>
      </table>
      <table className="vtbl vtbl--raw">
        <caption>원본 데이터 <span className="dim">(전처리 파일 '검색용_통합' 행 그대로)</span></caption>
        <tbody>
          {fail && <tr><td>원본 파일을 불러오지 못했습니다.</td></tr>}
          {!fail && !row && <tr><td className="dim">불러오는 중…</td></tr>}
          {row && Object.entries(row).filter(([, v]) => v !== "").map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>)}
        </tbody>
      </table>
      <p className="evi__foot">
        <Link to={`/data?id=${encodeURIComponent(c.id)}`}>데이터 출처에서 보기</Link>
        <a href={c.link} target="_blank" rel="noopener noreferrer">센터 안내 페이지</a>
      </p>
    </div>
  );
}

/* ---------- 선택한 조합의 시간표 ---------- */
function Timetable({ combo, state }) {
  const from = Math.floor(combo.from / 60) * 60;
  const to = Math.max(Math.ceil(combo.to / 60) * 60, from + 120);
  const span = Math.max(60, to - from);
  const hours = [];
  for (let t = from; t <= to; t += 60) hours.push(t);
  const pos = (t) => `${((t - from) / span) * 100}%`;
  return (
    <div className="tt" aria-label="시간표">
      <div className="tt__row tt__row--head"><span /><span className="tt__lane">{hours.map((h) => <i key={h} style={{ left: pos(h) }}>{toTime(h)}</i>)}</span></div>
      {combo.assign.flatMap((a) => a.unit.map((m) => (
        <div className="tt__row" key={m.id}>
          <span className="tt__who">{nameOf(state, m)}</span>
          <span className="tt__lane">
            {hours.map((h) => <b key={h} style={{ left: pos(h) }} aria-hidden="true" />)}
            <span className="tt__bar" style={{ left: pos(a.start), width: `${(a.course.dur / span) * 100}%` }}>{toTime(a.start)}~{toTime(a.start + a.course.dur)} {a.course.sport}</span>
          </span>
        </div>
      )))}
    </div>
  );
}

export default function Service() {
  const { search } = useLocation();
  const shared = useMemo(() => {
    const q = new URLSearchParams(search).get("q");
    return q ? decodeState(q) : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [center, setCenter] = useState(shared?.center || DEFAULTS.center);
  const [days, setDays] = useState(shared?.days || DEFAULTS.days);
  const [slots, setSlots] = useState(shared?.slots || DEFAULTS.slots);
  const [custom, setCustom] = useState(shared?.custom || { start: "10:00", end: "12:00" });
  const [groupType, setGroupType] = useState(shared?.groupType || DEFAULTS.groupType);
  const [mode, setMode] = useState(shared?.mode || DEFAULTS.mode);
  const [align, setAlign] = useState(shared?.align || DEFAULTS.align);
  const [sort, setSort] = useState(shared?.sort || "time");
  const [members, setMembers] = useState(() => (shared?.members?.length ? shared.members.map((m) => newMember(m)) : initialMembers()));
  const [budget, setBudget] = useState(shared?.budget || { min: "", max: "" });
  const [copied, setCopied] = useState(false);
  const [rosterCopied, setRosterCopied] = useState("");
  const [requested, setRequested] = useState(false);
  const [query, setQuery] = useState(null); // 검색 버튼을 누른 시점의 조건
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [idx, setIdx] = useState(0);
  const [overrides, setOverrides] = useState({});
  const [openRow, setOpenRow] = useState(null); // { ai, kind: "evi" | "alt" }
  const [openAll, setOpenAll] = useState(true); // 검색 조건 모두 펼치기/접기
  const [membersOpen, setMembersOpen] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false); // 모바일
  const resultRef = useRef(null);

  const state = { center, days, slots, custom, mode, align, sort, members, budgetMin: budget.min, budgetMax: budget.max };
  const validOf = (st) => {
    const errs = {};
    for (const m of st.members) {
      const e = {};
      if (!m.gender) e.gender = true;
      const a = num(m.age);
      if (a == null || a < 1 || a > 110) e.age = true;
      if (e.gender || e.age) errs[m.id] = e;
    }
    return { errs, ok: !Object.keys(errs).length && st.days.length > 0 && windows(st).length > 0 };
  };

  const run = (st = state, scroll = true) => {
    const { errs, ok } = validOf(st);
    setErrors(errs);
    if (!st.days.length || !windows(st).length) { setFormError("요일과 시간대를 하나 이상 선택하십시오."); return; }
    if (!ok) { setFormError("구성원의 성별과 나이를 모두 입력하십시오."); return; }
    setFormError("");
    setQuery(JSON.parse(JSON.stringify(st)));
    if (scroll) setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 30);
  };
  // 처음 들어왔을 때(또는 공유 링크로 열었을 때) 바로 결과를 보여 줍니다.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { run(state, false); }, []);
  // 정렬은 바로 반영
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (query) setQuery((q) => ({ ...q, sort })); }, [sort]);

  const base = useMemo(() => (query ? recommend(query) : null), [query]);
  useEffect(() => { setIdx(0); setOverrides({}); setOpenRow(null); setRequested(false); setCopied(false); }, [base]);
  const tips = useMemo(() => (base && !base.results.length ? suggest(query) : []), [base, query]);
  useEffect(() => { if (base && !base.results.length) recordDemand(query, "zero"); }, [base, query]);

  const applyTip = (patch) => {
    const next = { ...state, ...patch };
    if (patch.days) setDays(patch.days);
    if (patch.slots) setSlots(patch.slots);
    if (patch.center) setCenter(patch.center);
    if (patch.mode) setMode(patch.mode);
    if ("budgetMax" in patch) setBudget({ min: patch.budgetMin || "", max: patch.budgetMax || "" });
    if (patch.members) setMembers(patch.members);
    run(next, false);
  };

  const combo = useMemo(() => {
    if (!base || !base.results.length) return null;
    const r = base.results[Math.min(idx, base.results.length - 1)];
    const assign = r.assign.map((a, ai) => {
      const code = overrides[`${idx}-${ai}`];
      if (!code) return { ...a };
      const c = a.alts.find((x) => x.id === code);
      return { ...a, course: c, start: c.flexible ? flexStart(c, r.from) : toMin(c.start) };
    });
    return finalize({ day: r.day, assign }, r.align);
  }, [base, idx, overrides]);

  useEffect(() => {
    if (!Object.keys(errors).length) return;
    setErrors(validOf(state).errs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [members]);

  const updateMember = (id, patch) => setMembers((ms) => ms.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  const toggleIn = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const swap = (ai, code) => { setOverrides((o) => ({ ...o, [`${idx}-${ai}`]: code })); setOpenRow(null); };
  const reset = () => {
    setCenter(DEFAULTS.center); setDays(DEFAULTS.days); setSlots(DEFAULTS.slots); setGroupType(DEFAULTS.groupType);
    setMode(DEFAULTS.mode); setAlign(DEFAULTS.align); setBudget({ min: "", max: "" }); setCustom({ start: "10:00", end: "12:00" });
    setMembers(initialMembers()); setErrors({}); setFormError("");
  };

  const centerName = CENTERS.find((c) => c.id === center).name;
  const slotText = slots.map((id) => (id === "custom" ? `${custom.start}~${custom.end}` : SLOTS.find((x) => x.id === id).label)).join(", ");
  const q = query || state;
  const qCenter = CENTERS.find((c) => c.id === q.center).name;
  const n = base?.results.length || 0;
  const walk = combo ? walkMinutes(combo.facilities) : 0;
  const memberOf = (m) => (query ? query.members.find((x) => x.id === m.id) || m : m);

  return (
    <div className="svc">
      <div className="sub-head">
        <div className="wrap sub-head__in">
          <h1>강좌 찾기</h1>
          <nav className="crumb" aria-label="현재 위치"><Link to="/">홈</Link> &gt; <span>강좌 찾기</span></nav>
        </div>
      </div>

      <div className="wrap svc__body">
        <p className="lead">함께 이용할 구성원의 성별과 나이를 입력하면 같은 센터에서 같은 시간대에 수강할 수 있는 강좌 조합을 검색합니다.</p>

        <div className="svc__grid">
        <button type="button" className="svc__filter-btn" aria-expanded={filtersOpen} aria-controls="filters" onClick={() => setFiltersOpen((v) => !v)}>
          검색 조건 <span className="dim">{centerName} · {days.join("·") || "요일 없음"} · {slotText || "시간대 없음"}</span> <span aria-hidden="true">{filtersOpen ? "▲" : "▼"}</span>
        </button>
        <aside id="filters" className={`side${filtersOpen ? " is-open" : ""}`} aria-label="검색 조건">
          <div className="side__head">
            <h2>검색 조건</h2>
            <button type="button" className="b-sm" onClick={() => { setOpenAll((v) => !v); }}>{openAll ? "모두 접기" : "모두 펼치기"}</button>
          </div>
          <Fold title="센터" value={centerName} all={openAll}>
            <span className="vlist">
              {CENTERS.map((c) => (
                <label key={c.id}><input type="radio" name="center" checked={center === c.id} onChange={() => setCenter(c.id)} /> {c.name}{c.id === "olympic" ? <span className="dim"> (수영장·스포츠센터)</span> : ""}</label>
              ))}
            </span>
          </Fold>
          <Fold title="요일" value={days.join(", ") || "선택 없음"} all={openAll}>
            <span className="checks checks--days">
              {DAYS.map((d) => <label key={d}><input type="checkbox" checked={days.includes(d)} onChange={() => setDays(toggleIn(days, d))} /> {d}</label>)}
            </span>
          </Fold>
          <Fold title="시간대" value={slotText || "선택 없음"} all={openAll}>
            <span className="vlist">
              {SLOTS.filter((x) => x.id !== "custom").map((x) => (
                <label key={x.id}><input type="checkbox" checked={slots.includes(x.id)} onChange={() => setSlots(toggleIn(slots, x.id))} /> {x.label} <span className="dim">{SLOT_TEXT[x.id]}</span></label>
              ))}
              <label><input type="checkbox" checked={slots.includes("custom")} onChange={() => setSlots(toggleIn(slots, "custom"))} /> 직접 입력</label>
            </span>
            {slots.includes("custom") && (
              <span className="inline mt">
                <input className="inp" type="time" step="600" value={custom.start} onChange={(e) => setCustom({ ...custom, start: e.target.value })} aria-label="시작 시각" /> ~
                <input className="inp" type="time" step="600" value={custom.end} onChange={(e) => setCustom({ ...custom, end: e.target.value })} aria-label="종료 시각" />
              </span>
            )}
          </Fold>
          <Fold title="단체 유형" value={groupType} all={openAll}>
            <select className="inp inp--full" value={groupType} onChange={(e) => { const g = GROUP_TYPES.find((x) => x.id === e.target.value); setGroupType(g.id); setMode(g.mode); }} aria-label="단체 유형">
              {GROUP_TYPES.map((g) => <option key={g.id}>{g.id}</option>)}
            </select>
          </Fold>
          <Fold title="수강 방식" value={MODES.find((x) => x.id === mode).label} all={openAll}>
            <span className="vlist">
              {MODES.map((md) => <label key={md.id}><input type="radio" name="mode" checked={mode === md.id} onChange={() => setMode(md.id)} /> {md.label}</label>)}
            </span>
          </Fold>
          <Fold title="시간 배치" value={ALIGN_LABEL[align]} all={openAll}>
            <span className="vlist">
              <label><input type="radio" name="align" checked={align === "same"} onChange={() => setAlign("same")} /> 동시 수강 <span className="dim">같은 시각 시작</span></label>
              <label><input type="radio" name="align" checked={align === "chain"} onChange={() => setAlign("chain")} /> 연속 수강 <span className="dim">앞 수업 후 다음 수업</span></label>
            </span>
          </Fold>
          <Fold title="월 수강료 합계" value={budget.min || budget.max ? `${budget.min || 0}~${budget.max || ""}원` : "제한 없음"} all={openAll} defaultOpen={false}>
            <span className="inline">
              <input className="inp inp--won2" type="number" min="0" step="10000" inputMode="numeric" value={budget.min} onChange={(e) => setBudget({ ...budget, min: e.target.value })} aria-label="합계 최소" /> ~
              <input className="inp inp--won2" type="number" min="0" step="10000" inputMode="numeric" value={budget.max} onChange={(e) => setBudget({ ...budget, max: e.target.value })} aria-label="합계 최대" /> 원
            </span>
          </Fold>
        </aside>

        <div className="svc__main">
        {/* 구성원 */}
        <div className="h-row">
          <h2 className="h-bar h-bar--first">
            <button type="button" className="fold-h" aria-expanded={membersOpen} onClick={() => setMembersOpen((v) => !v)}>
              구성원 <span className="cnt">({members.length}명)</span> <span className="fold-ico" aria-hidden="true">{membersOpen ? "▲" : "▼"}</span>
            </button>
          </h2>
          {membersOpen && <button type="button" className="b-sm" onClick={() => setMembers([...members, newMember()])}>+ 구성원 추가</button>}
        </div>
        {!membersOpen && <p className="fold-sum">{members.map((m, i) => `${nameOf(state, m)}(${m.gender || "?"}·${m.age || "?"})`).join(", ")}</p>}
        {membersOpen && <>
        <table className="ltbl ltbl--members">
          <thead>
            <tr><th scope="col" className="c-no">번호</th><th scope="col">이름</th><th scope="col">성별<em>*</em></th><th scope="col">나이<em>*</em></th>{mode === "bundle" && <th scope="col">묶음</th>}<th scope="col">희망 종목 및 조건</th><th scope="col">관리</th></tr>
          </thead>
          <tbody>
            {members.map((m, i) => (
              <MemberRows key={m.id} m={m} idx={i} state={state} err={errors[m.id] || {}}
                update={(p) => updateMember(m.id, p)} remove={() => setMembers(members.filter((x) => x.id !== m.id))} canRemove={members.length > 1} />
            ))}
          </tbody>
        </table>
        <p className="note"><em>*</em> 표시는 필수 입력 항목입니다. 희망 종목을 선택하지 않으면 전체 종목에서 검색합니다.</p>
        </>}
        {formError && <p className="msg msg--err" role="alert">{formError}</p>}
        <div className="btn-center">
          <button type="button" className="b-lg b-lg--line" onClick={reset}>초기화</button>
          <button type="button" className="b-lg" onClick={() => run()}>검색</button>
        </div>

        {/* 결과 */}
        <div ref={resultRef} className="result">
          <div className="h-row">
            <h2 className="h-bar">검색 결과</h2>
            {base?.results.length > 0 && (
              <label className="sort">
                <span className="sr-only">정렬</span>
                <select className="inp" value={sort} onChange={(e) => setSort(e.target.value)}>
                  {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
              </label>
            )}
          </div>

          {!base && <p className="box-empty">검색 조건을 입력하고 [검색]을 누르십시오.</p>}

          {base && !combo && (
            <>
              <p className="box-empty box-empty--warn">{base.reason}</p>
              {tips.length > 0 && (
                <>
                  <h3 className="h-sub">조건 변경 시 검색 가능한 조합</h3>
                  <table className="ltbl">
                    <thead><tr><th scope="col">변경 내용</th><th scope="col" className="num">조합 수</th><th scope="col">예시</th><th scope="col">적용</th></tr></thead>
                    <tbody>
                      {tips.map((t) => (
                        <tr key={t.kind + t.text}>
                          <td className="left">{t.text.replace(/면$/, "")}</td>
                          <td className="num">{fmt(t.count)}건</td>
                          <td className="left">{t.best.day}요일 {toTime(t.best.from)} 시작 · 월 {won(t.best.total)}</td>
                          <td><button type="button" className="b-sm" onClick={() => applyTip(t.patch)}>적용</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="note">※ 각 변경 내용은 조건을 바꿔 다시 검색했을 때 실제로 조합이 나오는 경우만 표시합니다.</p>
                </>
              )}
              <div className="req">
                <p><strong>강좌 개설 요청</strong> 원하는 시간대에 강좌가 없으면 현재 조건을 개설 요청으로 접수할 수 있습니다. 이름은 저장하지 않으며 연령대·요일·시간대·희망 종목만 기록합니다.</p>
                {requested
                  ? <p className="msg msg--ok">접수되었습니다. <Link to="/insights">센터 운영 분석에서 확인</Link></p>
                  : <button type="button" className="b-sm" onClick={() => { recordDemand(query, "request"); setRequested(true); }}>개설 요청</button>}
              </div>
            </>
          )}

          {combo && (
            <>
              <p className="count">
                총 <strong>{fmt(base.total)}</strong>건 중 {SORTS.find((s) => s.id === (query.sort || "time")).label}으로 {n}건 표시
                <span className="dim"> · {qCenter} · {query.days.join(", ")}요일 · {ALIGN_LABEL[query.align]}{!base.exact ? " · 후보가 많아 일부만 비교" : ""}</span>
              </p>
              <div className="tbl-scroll">
                <table className="ltbl ltbl--list">
                  <thead>
                    <tr>
                      <th scope="col">순위</th><th scope="col">요일</th><th scope="col">시간</th>
                      <th scope="col">{query.align === "chain" ? "대기" : "시작 차이"}</th>
                      <th scope="col" className="left">구성원별 강좌</th><th scope="col">시설</th><th scope="col" className="num">월 합계</th>
                    </tr>
                  </thead>
                  <tbody>
                    {base.results.map((r, i) => (
                      <tr key={i} className={idx === i ? "is-sel" : ""} onClick={() => { setIdx(i); setOpenRow(null); }}>
                        <td><button type="button" className="rank" aria-pressed={idx === i} onClick={() => { setIdx(i); setOpenRow(null); }}>{i + 1}</button></td>
                        <td>{r.day}</td>
                        <td className="nowrap">{toTime(r.from)}~{toTime(r.to)}</td>
                        <td>{r.align === "chain" ? `${r.wait}분` : `${r.spread}분`}</td>
                        <td className="left">{r.assign.map((a) => `${a.unit.map((m) => nameOf(query, m)).join("·")} ${a.course.name.replace(/^\d{1,2}시\s*/, "")}`).join(" / ")}</td>
                        <td className="nowrap">{r.facilities.length > 1 ? "2곳" : r.facilities[0].replace("올림픽공원", "").replace("올림픽", "")}</td>
                        <td className="num nowrap">{fmt(r.total)}원</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <h3 className="h-sub">{idx + 1}순위 조합 상세 <span className="dim">— {combo.day}요일 {toTime(combo.from)}~{toTime(combo.to)}, {combo.facilities.length > 1 ? `시설 간 도보 약 ${walk || "?"}분` : `${combo.facilities[0]} 한 곳`}, 월 합계 {won(combo.total)}</span></h3>
              <div className="tbl-scroll">
                <table className="ltbl ltbl--detail">
                  <thead>
                    <tr><th scope="col">구성원</th><th scope="col">종목</th><th scope="col" className="left">강좌명 (강좌ID)</th><th scope="col">시간</th><th scope="col">대상</th><th scope="col">레벨</th><th scope="col">유형</th><th scope="col" className="num">정원</th><th scope="col" className="num">월 수강료</th><th scope="col">보기</th></tr>
                  </thead>
                  <tbody>
                    {combo.assign.map((a, ai) => {
                      const c = a.course;
                      // 같은 시작 시각 → 같은 종목 → 시각 차이 순 (자리가 없을 때 바꿔 들을 강좌를 먼저)
                      const st = (x) => (x.flexible ? a.start : toMin(x.start));
                      const alts = a.alts.filter((x) => x.id !== c.id)
                        .sort((x, y) => (st(x) !== a.start) - (st(y) !== a.start) || (x.sport !== c.sport) - (y.sport !== c.sport) || Math.abs(st(x) - a.start) - Math.abs(st(y) - a.start))
                        .slice(0, 8);
                      const isOpen = openRow?.ai === ai;
                      return (
                        <FragmentRows key={ai}>
                          <tr className={isOpen ? "is-open" : ""}>
                            <td className="nowrap">{a.unit.map((m) => { const mm = memberOf(m); return `${nameOf(query, mm)}(${mm.gender}·${mm.age})`; }).join(", ")}</td>
                            <td className="nowrap">{c.sport}</td>
                            <td className="left">{c.name} <span className="dim">({c.code || c.id})</span>{c.freeNote && <span className="dim block">{c.freeNote}</span>}</td>
                            <td className="nowrap">{toTime(a.start)}~{toTime(a.start + c.dur)}{c.flexible && <span className="dim block">자유 이용</span>}</td>
                            <td className="nowrap">{ageText(c)}</td>
                            <td className="nowrap">{levelText(c)}{c.levelKind === "unknown" && <sup title={c.levelBasis}>미표기</sup>}</td>
                            <td className="nowrap">{c.type === "소수정예" ? `소수정예(${c.cap}인)` : c.type}</td>
                            <td className="num nowrap">{c.cap}명{isSmall(c) && <span className="tag-small" title={`정원 ${SMALL_CAP}명 이하라 자리 경쟁이 클 수 있습니다. 잔여석은 아닙니다.`}>정원 적음</span>}</td>
                            <td className="num nowrap">{fmt(c.price)}원</td>
                            <td className="nowrap">
                              <a className="b-sm b-apply" href={applyUrl(c)} target="_blank" rel="noopener noreferrer" title="한국체육산업개발 온라인 수강신청으로 이동">신청</a>
                              <button type="button" className="b-sm" aria-expanded={isOpen && openRow.kind === "evi"} onClick={() => setOpenRow(isOpen && openRow.kind === "evi" ? null : { ai, kind: "evi" })}>근거</button>
                              {alts.length > 0 && <button type="button" className="b-sm" aria-expanded={isOpen && openRow.kind === "alt"} onClick={() => setOpenRow(isOpen && openRow.kind === "alt" ? null : { ai, kind: "alt" })}>변경</button>}
                            </td>
                          </tr>
                          {isOpen && (
                            <tr className="row-sub">
                              <td colSpan={10}>
                                {openRow.kind === "evi" ? <Evidence c={c} /> : (
                                  <table className="ltbl ltbl--alt">
                                    <caption className="left">이 요일에 바꿔 들을 수 있는 다른 강좌 <span className="dim">— 같은 시각 강좌부터</span></caption>
                                    <thead><tr><th scope="col" className="left">강좌명</th><th scope="col">시간</th><th scope="col">시설</th><th scope="col">레벨</th><th scope="col" className="num">월 수강료</th><th scope="col">선택</th></tr></thead>
                                    <tbody>
                                      {alts.map((x) => (
                                        <tr key={x.id}>
                                          <td className="left">{x.name}</td>
                                          <td className="nowrap">{x.flexible ? "자유 이용" : `${x.start}~${toTime(toMin(x.start) + x.dur)}`}{st(x) === a.start ? <span className="tag-same">같은 시각</span> : <span className="dim"> ({st(x) < a.start ? `${a.start - st(x)}분 빠름` : `${st(x) - a.start}분 늦음`})</span>}</td>
                                          <td className="nowrap">{x.facility}</td>
                                          <td className="nowrap">{levelText(x)}</td>
                                          <td className="num nowrap">{fmt(x.price)}원</td>
                                          <td><button type="button" className="b-sm" onClick={() => swap(ai, x.id)}>선택</button></td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                )}
                              </td>
                            </tr>
                          )}
                        </FragmentRows>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="seat-box">
                <strong>자리가 없을 때</strong>
                <ol>
                  <li>[신청]을 누르면 한국체육산업개발 온라인 수강신청으로 이동합니다. 잔여석은 공공데이터에 없어 신청 화면에서 확인합니다.</li>
                  <li>정원이 찬 강좌는 [변경]에서 다른 강좌로 바꾸면, 나머지 구성원의 강좌는 그대로 유지됩니다. 같은 시각 강좌가 먼저 나옵니다.</li>
                  <li>그래도 맞지 않으면 위 목록에서 다른 순위 조합을 고르십시오. 신청 명단 엑셀에는 같은 시간대(30분 이내)의 예비 강좌가 구성원별로 최대 2개 함께 저장됩니다.</li>
                </ol>
              </div>

              <Timetable combo={combo} state={query} />

              <div className="btn-right">
                {EMBED ? (
                  <button type="button" className="b-sm" onClick={async () => {
                    const text = rosterRows(combo, query, nameOf, qCenter).map((r) => r.join("\t")).join("\n");
                    try { await navigator.clipboard.writeText(text); setRosterCopied("ok"); } catch { setRosterCopied("fail"); }
                  }}>{rosterCopied === "ok" ? "복사됨 — 엑셀에 붙여넣기" : "신청 명단 복사(엑셀용)"}</button>
                ) : (
                  <>
                    <button type="button" className="b-sm" onClick={() => downloadCSV(rosterRows(combo, query, nameOf, qCenter), `그룹핏_신청명단_${combo.day}요일.csv`)}>신청 명단 엑셀 저장</button>
                    <button type="button" className="b-sm" onClick={() => window.print()}>인쇄</button>
                    <button type="button" className="b-sm" onClick={async () => {
                      const url = shareUrl({ ...query, groupType, budgetMin: query.budgetMin, budgetMax: query.budgetMax });
                      try { await navigator.clipboard.writeText(url); } catch { window.prompt("아래 주소를 복사하십시오.", url); }
                      setCopied(true);
                    }}>{copied ? "주소 복사됨" : "검색 조건 링크 복사"}</button>
                  </>
                )}
              </div>
              {EMBED && rosterCopied === "fail" && <p className="note">이 화면에서는 복사가 막혀 있습니다. 표를 직접 선택해 복사하십시오.</p>}
            </>
          )}

          <ul className="notes">
            <li>정원은 강좌 전체 정원이며 잔여석이 아닙니다. '정원 적음'은 정원이 {SMALL_CAP}명 이하인 강좌 표시입니다. 실제 신청 가능 여부와 수강료는 수강신청 화면에서 확인하십시오.</li>
            <li>수강료는 원본의 금액을 월 수강료로 표시하며 할인·추가 비용은 반영하지 않습니다.</li>
            <li>대상 나이와 레벨 중 일부는 강좌명에서 추정한 값이며, [근거]에서 추정 여부와 원본 값을 확인할 수 있습니다.</li>
            <li>기준: 한국체육산업개발 강좌정보 운영 중 강좌 {fmt(COURSES.length)}개 (최신 수강월 올림픽공원 {MONTHS.olympic}, 일산 {MONTHS.ilsan}, 분당 {MONTHS.bundang}). <Link to="/data">데이터 출처</Link></li>
          </ul>
        </div>
        </div>
        </div>
      </div>
    </div>
  );
}

function FragmentRows({ children }) { return <>{children}</>; }
