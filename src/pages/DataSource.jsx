import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import RAW from "../data/courses.json";
import { COURSES, CENTERS, MONTHS } from "../data/courses.js";
import { loadRawRows } from "../lib/raw.js";
import "../styles/service.css";
import "../styles/insights.css";

const PIPE = RAW.pipeline;
const META = RAW.meta;
const fmt = (n) => n.toLocaleString("ko-KR");

const RAW_MODE = PIPE.mode === "raw";
const STEP = RAW_MODE ? "원본 변환" : "사이트 변환";
const RULES = [
  ["운영 중 판단", RAW_MODE
    ? "같은 강좌(강좌번호·강좌명·시간·요일)는 가장 최근 회차 한 줄만 남기고, 그 회차가 시설별 최신 수강월 전에 끝났거나 12개월보다 오래됐으면 제외"
    : "종료일이 파일 기준일 이후이고, 최근 12개월 안에 열린 회차이며, 폐강·미운영 표시가 없는 강좌", RAW_MODE ? STEP : "전처리(엑셀)"],
  RAW_MODE && ["수강월", "기간 시작일의 연·월. 일산 원본의 '시작월' 열은 연도가 기간과 어긋난 값이 많아 쓰지 않음", "원본 변환"],
  ["제외", "폐강·미운영·모집중지 표시, 임직원 전용, 수강료가 숫자가 아님, 시작·종료 시각 오류 — 사유별 개수를 위 처리 단계 표에 공개", STEP],
  ["나이", "강좌명의 출생연도·나이·학년·대상 낱말을 먼저 쓰고, 없으면 수강대상 원문. 출생연도는 해당 회차 연도 기준으로 환산", RAW_MODE ? STEP : "전처리(엑셀)"],
  ["올림픽공원스포츠센터 대상", "원본의 수강대상 열이 비어 있어, 센터 강좌안내에 적힌 대상 '성인 및 청소년'을 적용(청소년은 13세부터로 환산) · 이전에는 성인반으로 간주하던 강좌", STEP],
  ["레벨", "강좌명의 반 이름에서만 추출: 기초·입문·초급 → 초급, 중급 → 중급, 상급·교정·연수·마스터 → 고급", STEP],
  ["레벨 구분 없음", "같은 센터의 같은 종목에 레벨별 반이 하나도 없거나(예: 요가) 자유이용 → 레벨을 골라도 추천", STEP],
  ["레벨 미표기", "같은 종목에 레벨별 반이 있는데 이 강좌만 표기가 없음 → 레벨을 고른 구성원에게는 추천하지 않음('레벨 미표기 강좌 포함'을 켜면 추천)", STEP],
  ["자유수영 요일", "'(토.자유수영)'처럼 강습에 딸린 자유수영 요일은 강습 요일에서 빼고 '토요일 자유수영 포함'으로 표시 (해당 강습 등록자만 이용 가능) · {n}개 강좌", STEP],
  ["나이 정보 없음", "위 규칙으로도 나이를 알 수 없는 강좌는 19세 이상 강좌로 간주(어린이에게 성인반을 추천하지 않기 위함) · {u}개 강좌", STEP],
  ["개인레슨", "정원 2명 이하 또는 PT·1:1·개인 표기 → 단체 추천 기본 제외(강습 유형에서 고를 수 있음)", RAW_MODE ? STEP : "전처리(엑셀)"],
  ["검색 그룹", "올림픽수영장 + 올림픽공원스포츠센터 = 올림픽공원(두 시설 사이 도보 약 12분)", STEP],
  ["강좌설명 연결", "강좌설명 데이터(15147992)를 센터 + 종목명으로 연결", RAW_MODE ? STEP : "전처리(엑셀)"],
].filter(Boolean);

const LIMITS = [
  "정원은 강좌 전체 정원이며 잔여석이 아닙니다. 등록 현황·실시간 좌석 정보는 데이터에 없습니다.",
  "수강료는 원본 금액을 월 수강료로 해석합니다. 할인·추가 비용·전체 기간 총액은 계산하지 않습니다.",
  "강사명·잔여석·강좌별 신청 주소는 데이터에 없습니다. [신청]은 한국체육산업개발 온라인 수강신청(올림픽수영장·일산 원본의 링크주소)으로 연결하고, 종목 설명은 강좌설명 데이터의 링크로 연결합니다.",
  "'청소년'의 시작 나이는 원문에 없어 13세(중학생)부터로 환산했습니다. 정확한 나이 기준은 센터에 확인해야 합니다.",
  "기준 월은 파일에서 계산한 시설별 최신 수강월입니다. 현재 달의 시간표라는 보장은 없습니다.",
  "공공데이터 이용허락 범위는 각 데이터셋 페이지에서 확인해야 합니다.",
];

function CourseLookup() {
  const { search } = useLocation();
  const [id, setId] = useState(() => new URLSearchParams(search).get("id") || "");
  const [input, setInput] = useState(id);
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState(false);
  useEffect(() => { loadRawRows().then(setRows).catch(() => setErr(true)); }, []);
  const hits = useMemo(() => COURSES.filter((c) => id && (c.id === id || c.code === id)), [id]);
  return (
    <>
      <form className="find" onSubmit={(e) => { e.preventDefault(); setId(input.trim()); }}>
        <label className="sr-only" htmlFor="cid">강좌ID</label>
        <input id="cid" className="inp" value={input} onChange={(e) => setInput(e.target.value)} placeholder="강좌ID 입력 (예: 1013651)" />
        <button type="submit" className="b-sm">조회</button>
      </form>
      {err && <p className="box-empty">원본 파일을 불러오지 못했습니다.</p>}
      {id && !hits.length && <p className="box-empty">해당 강좌ID가 추천 대상 강좌에 없습니다.</p>}
      {hits.map((c) => {
        const row = rows?.[c.rawKey];
        return (
          <table key={c.id} className="ftbl" style={{ marginBottom: 16 }}>
            <caption className="left" style={{ paddingBottom: 6, fontWeight: 700 }}>{c.name} <span className="dim">({c.code})</span></caption>
            <tbody>
              {!row && <tr><td colSpan={2} className="dim">{err ? "-" : "불러오는 중…"}</td></tr>}
              {row && Object.entries(row).map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{v === "" ? <span className="dim">(빈 값)</span> : v}</td></tr>)}
            </tbody>
          </table>
        );
      })}
    </>
  );
}

export default function DataSource() {
  const rawTotal = Object.values(PIPE.rawRows).reduce((a, b) => a + b, 0);
  return (
    <div className="dat">
      <div className="sub-head">
        <div className="wrap sub-head__in">
          <h1>데이터 출처</h1>
          <nav className="crumb" aria-label="현재 위치"><Link to="/">홈</Link> &gt; <span>데이터 출처</span></nav>
        </div>
      </div>
      <div className="wrap dat__body">
        <p className="lead">추천에 사용한 공공데이터의 출처, 처리 과정, 파일 지문과 강좌별 원본 행을 공개합니다. 같은 파일로 변환하면 같은 결과가 나오는지 자동 테스트(npm test)로 확인합니다.</p>

        <h2 className="h-bar">사용 데이터</h2>
        <div className="tbl-scroll">
          <table className="ltbl">
            <thead><tr><th scope="col">데이터셋 ID</th><th scope="col">이름</th><th scope="col">용도</th><th scope="col">바로가기</th></tr></thead>
            <tbody>
              {META.datasets.map((d) => (
                <tr key={d.id}>
                  <td>{d.id}</td><td className="left">{d.name}</td><td className="left">{d.note || "강좌 시간표·대상·수강료"}</td>
                  <td><a className="b-sm" href={`https://www.data.go.kr/data/${d.id}/fileData.do`} target="_blank" rel="noopener noreferrer">공공데이터포털</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 className="h-bar">기준 정보</h2>
        <table className="ftbl">
          <tbody>
            <tr><th scope="row">센터별 최신 수강월</th><td>{CENTERS.map((c) => `${c.name} ${MONTHS[c.id]}`).join(" / ")}</td></tr>
            {META.files.map((f) => (
              <tr key={f.name}><th scope="row">{f.name}</th><td>SHA-256 <code>{f.sha256}</code>{f.rows ? ` · ${fmt(f.rows)}행` : ""}</td></tr>
            ))}
            <tr><th scope="row">변환 방식</th><td>{RAW_MODE
              ? <>공공데이터포털 원본 CSV 4개에서 바로 변환 (기준일 {PIPE.asOf}) · 시설별 기준월 {Object.entries(PIPE.base).map(([k, v]) => `${k} ${v}`).join(" / ")}</>
              : <>팀 전처리 파일(엑셀 '검색용_통합')에서 변환 · 원본 CSV를 <code>data/raw/</code>에 두면 원본부터 변환</>}</td></tr>
            <tr><th scope="row">다시 만들기</th><td><code>npm run fetch-data</code> (원본 4개 내려받기) → <code>npm run data</code> (변환) → <code>npm test</code> (규칙·재현성 확인)</td></tr>
            <tr><th scope="row">변환 규칙</th><td><code>scripts/lib/raw-pipeline.mjs</code> 한 파일 · 예시 데이터 테스트 <code>tests/pipeline.test.mjs</code></td></tr>
          </tbody>
        </table>

        <h2 className="h-bar">처리 단계</h2>
        <table className="ltbl">
          <thead><tr><th scope="col">단계</th><th scope="col">내용</th><th scope="col">행 수</th></tr></thead>
          <tbody>
            <tr><td>원본</td><td className="left">4개 시설 강좌정보 전체 ({Object.entries(PIPE.rawRows).map(([k, v]) => `${k} ${fmt(v)}`).join(" · ")})</td><td className="num">{fmt(rawTotal)}</td></tr>
            {!RAW_MODE && <tr><td>운영 중 강좌</td><td className="left">최근 12개월·종료 전·폐강 아님 (팀 전처리 파일 '검색용_통합')</td><td className="num">{fmt(PIPE.sheetRows)}</td></tr>}
            {Object.entries(PIPE.dropped).map(([k, v]) => <tr key={k}><td>제외</td><td className="left">{k}</td><td className="num">−{fmt(v)}</td></tr>)}
            {PIPE.levelKinds && <tr><td>레벨</td><td className="left">표기 {fmt(PIPE.levelKinds.labeled)} · 구분 없는 종목 {fmt(PIPE.levelKinds.none)} · 미표기(레벨 선택 시 기본 제외) {fmt(PIPE.levelKinds.unknown)}</td><td className="num">-</td></tr>}
            <tr><td><strong>추천 대상</strong></td><td className="left"><strong>올림픽공원 {fmt(PIPE.byCenter.olympic)} · 일산 {fmt(PIPE.byCenter.ilsan)} · 분당 {fmt(PIPE.byCenter.bundang)}</strong></td><td className="num"><strong>{fmt(PIPE.courses)}</strong></td></tr>
          </tbody>
        </table>

        <h2 className="h-bar">전처리 규칙</h2>
        <div className="tbl-scroll">
          <table className="ltbl">
            <thead><tr><th scope="col">항목</th><th scope="col">규칙</th><th scope="col">처리 단계</th></tr></thead>
            <tbody>{RULES.map(([a, b, c]) => <tr key={a}><td className="nowrap">{a}</td><td className="left">{b.replace("{n}", fmt(PIPE.splitFreeDays)).replace("{u}", fmt(PIPE.ageUnknown ?? 0))}</td><td className="nowrap">{c}</td></tr>)}</tbody>
          </table>
        </div>

        <h2 className="h-bar">데이터 한계</h2>
        <ul className="notes">{LIMITS.map((l) => <li key={l}>{l}</li>)}</ul>

        <h2 className="h-bar">강좌별 원본 행 조회</h2>
        <CourseLookup />
        <p className="note">※ 추천 결과의 [근거] 버튼에서도 같은 원본 행을 볼 수 있습니다. <Link to="/service">강좌 찾기로 이동</Link></p>
      </div>
    </div>
  );
}
