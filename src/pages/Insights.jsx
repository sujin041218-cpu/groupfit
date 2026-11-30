import { useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { CENTERS, COURSES, MONTHS } from "../data/courses.js";
import { DAYS } from "../lib/recommend.js";
import { BANDS, PAIRS, MAIN_SLOTS, bandByDay, pairGrid, gapRows, demoRequests } from "../lib/insights.js";
import { VOC_SCAN, VOC_GROUPS, VOC_POSTS, vocUrl } from "../data/voc.js";
import { loadRequests, clearRequests, addRequests } from "../lib/requests.js";
import "../styles/service.css";
import "../styles/insights.css";

const SLOT_LABEL = { dawn: "새벽", am: "오전", noon: "점심", pm: "오후", eve: "저녁", custom: "직접 입력" };
const fmt = (n) => n.toLocaleString("ko-KR");

function DemandTable({ list, centerName }) {
  const rows = useMemo(() => {
    const m = new Map();
    for (const r of list) {
      const bands = [...new Set(r.members.map((x) => x.band))].join(" + ");
      const sports = [...new Set(r.members.flatMap((x) => x.sports))].slice(0, 4).join(", ") || "종목 무관";
      const key = [r.center, r.days.join("·"), r.slots.join(","), bands, sports].join("|");
      const cur = m.get(key) || { key, center: r.center, days: r.days.join("·"), slots: r.slots.map((s) => SLOT_LABEL[s] || s).join("·"), bands, sports, zero: 0, req: 0, demo: false };
      cur[r.kind === "request" ? "req" : "zero"]++;
      cur.demo = cur.demo || !!r.demo;
      m.set(key, cur);
    }
    return [...m.values()].sort((a, b) => b.req - a.req || b.zero - a.zero);
  }, [list]);
  if (!rows.length) return <p className="box-empty">아직 접수된 요청이 없습니다. 서비스를 운영하면 강좌 찾기에서 결과가 없던 조건과 이용자의 개설 요청이 여기에 센터·요일·시간대별로 모입니다.</p>;
  return (
    <div className="tbl-scroll">
      <table className="ltbl">
        <thead><tr><th scope="col">센터</th><th scope="col">요일</th><th scope="col">시간대</th><th scope="col">구성</th><th scope="col">희망 종목</th><th scope="col" className="num">개설 요청</th><th scope="col" className="num">검색 결과 없음</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <td className="nowrap">{centerName(r.center)}{r.demo && <span className="tag-demo">시연용</span>}</td>
              <td>{r.days}</td><td className="nowrap">{r.slots}</td><td className="nowrap">{r.bands}</td><td className="left">{r.sports}</td>
              <td className="num"><strong>{r.req}</strong></td><td className="num">{r.zero}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Insights() {
  const [center, setCenter] = useState("olympic");
  const [pair, setPair] = useState("kid-parent");
  const [reqs, setReqs] = useState(loadRequests);
  const byDay = useMemo(() => bandByDay(center), [center]);
  const grid = useMemo(() => pairGrid(center, pair), [center, pair]);
  const gaps = useMemo(() => gapRows(pair, grid), [pair, grid]);
  const p = PAIRS.find((x) => x.id === pair);
  const total = COURSES.filter((c) => c.center === center).length;
  const cells = grid.flatMap((r) => r.cells);
  const zero = cells.filter((c) => c.pairs === 0).length;
  const weekendZero = grid.filter((r) => /[토일]/.test(r.day)).flatMap((r) => r.cells).filter((c) => c.pairs === 0).length;
  const centerName = (id) => CENTERS.find((c) => c.id === id)?.name || id;
  const myReqs = reqs.filter((r) => r.center === center);
  const hasDemo = reqs.some((r) => r.demo);
  const demoMode = /(^|[?&])demo\b/.test(useLocation().search);

  return (
    <div className="ins">
      <div className="sub-head">
        <div className="wrap sub-head__in">
          <h1>센터 운영 분석</h1>
          <nav className="crumb" aria-label="현재 위치"><Link to="/">홈</Link> &gt; <span>센터 운영 분석</span></nav>
        </div>
      </div>

      <div className="wrap ins__body">
        <p className="lead">센터 운영 담당자용 화면입니다. 아래 표는 모두 공공데이터 강좌 시간표(원본 CSV)와 고객의 소리 공개 글로 계산했습니다. 맨 아래 개설 요청은 서비스를 운영하면 이용자 요청이 모이는 자리입니다.</p>

        <div className="tabs" role="tablist" aria-label="센터">
          {CENTERS.map((c) => (
            <button key={c.id} type="button" role="tab" aria-selected={center === c.id} className={center === c.id ? "is-on" : ""} onClick={() => setCenter(c.id)}>{c.name}</button>
          ))}
        </div>

        <h2 className="h-bar">현황</h2>
        <div className="tbl-scroll">
        <table className="ltbl ltbl--grid">
          <thead><tr><th scope="col">운영 중 강좌</th><th scope="col">최신 수강월</th><th scope="col">{p.label} 동시 수강 불가 시간대</th><th scope="col">주말 불가 시간대</th><th scope="col">개설 요청</th><th scope="col">결과 없음 검색</th></tr></thead>
          <tbody><tr>
            <td>{fmt(total)}개</td><td>{MONTHS[center]}</td><td><strong className="txt-red">{zero}</strong> / {cells.length}</td><td>{weekendZero} / 10</td>
            <td>{fmt(myReqs.filter((r) => r.kind === "request").length)}건</td><td>{fmt(myReqs.filter((r) => r.kind !== "request").length)}건</td>
          </tr></tbody>
        </table>
        </div>

        <div className="h-row">
          <h2 className="h-bar">가족 동시 수강 가능 조합 수</h2>
          <label className="sort">
            <span className="sr-only">가족 구성</span>
            <select className="inp" value={pair} onChange={(e) => setPair(e.target.value)}>
              {PAIRS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
            </select>
          </label>
        </div>
        <div className="tbl-scroll">
          <table className="ltbl ltbl--grid">
            <thead><tr><th scope="col">요일</th>{MAIN_SLOTS.map((s) => <th key={s.id} scope="col">{s.label}<span className="dim block">{s.range[0]}~{s.range[1]}</span></th>)}</tr></thead>
            <tbody>
              {grid.map((r) => (
                <tr key={r.day}>
                  <th scope="row" className={/[토일]/.test(r.day) ? "txt-red" : ""}>{r.day}</th>
                  {r.cells.map((c, i) => (
                    <td key={i} className={`num${c.pairs === 0 ? " is-zero" : ""}`} title={`${p.a} 강좌 ${c.a}개 · ${p.b} 강좌 ${c.b}개`}>{c.pairs === 0 ? "0" : fmt(c.pairs)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">※ {p.a}와 {p.b}가 시작 시각 30분 이내로 함께 수강할 수 있는 강좌 조합 수(개인레슨 제외). 음영 칸은 조합이 없는 시간대입니다.</p>

        <h2 className="h-bar">공백 시간대 <span className="cnt">({gaps.length}건)</span></h2>
        {gaps.length ? (
          <div className="tbl-scroll">
            <table className="ltbl">
              <thead><tr><th scope="col">번호</th><th scope="col">요일</th><th scope="col">시간대</th><th scope="col">{p.a} 강좌</th><th scope="col">{p.b} 강좌</th><th scope="col">검토 사항</th></tr></thead>
              <tbody>
                {gaps.slice(0, 10).map((g, i) => (
                  <tr key={g.day + g.slot.id}>
                    <td>{i + 1}</td><td>{g.day}</td><td className="nowrap">{g.slot.label}({g.slot.range[0]}~{g.slot.range[1]})</td>
                    <td className={g.a === 0 ? "txt-red" : ""}>{g.a}</td><td className={g.b === 0 ? "txt-red" : ""}>{g.b}</td>
                    <td className="left">{g.missing ? `${g.missing} 대상 강좌 개설 검토` : "강좌 시작 시각 조정 검토"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="box-empty">공백 시간대가 없습니다.</p>}
        <p className="note">※ 한쪽 연령대 강좌는 운영되지만 다른 쪽이 같은 시간대에 수강할 강좌가 없는 경우입니다. 주말·오후 순으로 정렬했습니다.</p>

        <h2 className="h-bar">연령대별 요일별 강좌 수</h2>
        <div className="tbl-scroll">
          <table className="ltbl ltbl--grid">
            <thead><tr><th scope="col">연령대</th>{DAYS.map((d) => <th key={d} scope="col" className={/[토일]/.test(d) ? "txt-red" : ""}>{d}</th>)}</tr></thead>
            <tbody>
              {byDay.map((r) => {
                const b = BANDS.find((x) => x.id === r.band);
                return (
                  <tr key={r.band}>
                    <th scope="row">{r.band}<span className="dim block">{b.min}~{Math.min(99, b.max)}세</span></th>
                    {r.cells.map((v, i) => <td key={i} className={`num${v === 0 ? " is-zero" : ""}`}>{v}</td>)}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="note">※ 단체로 수강 가능한 강좌 수. 강좌명·수강대상·센터 강좌안내로도 나이를 알 수 없는 강좌는 19세 이상 강좌로 집계했습니다.</p>


        <h2 className="h-bar">이용자 의견 (고객의 소리)</h2>
        <p className="lead-s">한국체육산업개발 고객의 소리 게시판 {fmt(VOC_SCAN.total)}건 중 공개 글 {fmt(VOC_SCAN.open)}건을 살펴봤습니다({VOC_SCAN.date} 조회). 가족·자녀가 함께 다니려는 문의와 시간대 개설 요청이 가장 많았습니다.</p>
        <div className="tbl-scroll">
          <table className="ltbl">
            <thead><tr><th scope="col">분류</th><th scope="col">공개 글</th><th scope="col">그룹핏의 대응</th></tr></thead>
            <tbody>{VOC_GROUPS.map((g) => <tr key={g.key}><td className="left nowrap">{g.name}</td><td className="num">{fmt(g.count)}건</td><td className="left">{g.answer}</td></tr>)}</tbody>
          </table>
        </div>
        <div className="tbl-scroll" style={{ marginTop: 12 }}>
          <table className="ltbl">
            <caption className="sr-only">관련 글</caption>
            <thead><tr><th scope="col">작성일</th><th scope="col">분류</th><th scope="col">요지</th><th scope="col">조회</th><th scope="col">원문</th></tr></thead>
            <tbody>
              {VOC_POSTS.map((p) => (
                <tr key={p.id}>
                  <td className="nowrap">{p.date}</td>
                  <td className="nowrap">{VOC_GROUPS.find((g) => g.key === p.group)?.name.split("·")[0]}</td>
                  <td className="left">{p.gist}</td>
                  <td className="num">{fmt(p.views)}</td>
                  <td><a className="b-sm" href={vocUrl(p.id)} target="_blank" rel="noopener noreferrer">보기</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="notes">
          <li>분류별 건수는 공개 글의 제목·본문 낱말로 센 값이라 관련 없는 글이 일부 섞여 있을 수 있습니다. 요지는 원문을 옮기지 않고 요약했으며 작성자 정보는 싣지 않았습니다.</li>
          <li>다자녀 할인 문의(7건)처럼 강좌 데이터에 없는 내용은 그룹핏이 다루지 않습니다.</li>
        </ul>

        <div className="h-row">
          <h2 className="h-bar">강좌 개설 요청 현황 <span className="cnt">(이용자 입력)</span></h2>
          <span className="btns">
            {demoMode && <button type="button" className="b-sm" onClick={() => setReqs(addRequests(demoRequests()))}>시연용 데이터 입력</button>}
            {reqs.length > 0 && <button type="button" className="b-sm" onClick={() => { clearRequests(); setReqs([]); }}>전체 삭제</button>}
          </span>
        </div>
        <DemandTable list={reqs} centerName={centerName} />
        <ul className="notes">
          <li>'강좌 찾기'에서 결과가 없었던 검색과 개설 요청을 조건별로 집계합니다. 이름 등 개인정보는 저장하지 않습니다.</li>
          <li>현재는 이 브라우저에 저장된 기록만 표시하며, 운영 시에는 서버에서 센터별로 집계합니다.</li>
          {hasDemo && <li>'시연용' 표시 행은 공백 시간대를 바탕으로 만든 가상 기록이며 실제 요청이 아닙니다.</li>}
        </ul>
      </div>
    </div>
  );
}
