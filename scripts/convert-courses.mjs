// 강좌 데이터 변환 → src/data/courses.json, public/data/raw-rows.json
// 실행: npm run data
//
// 두 가지 경로가 있습니다.
//  1) 원본 경로(기본): data/raw/ 에 공공데이터포털 원본 CSV 4개가 있으면 그것부터 바로 시작합니다.
//     원본은 npm run fetch-data 로 내려받거나, 데이터셋 페이지에서 직접 받아 data/raw/ 에 넣으면 됩니다.
//     규칙은 scripts/lib/raw-pipeline.mjs 한 곳에 있고 tests/pipeline.test.mjs 로 확인합니다.
//  2) 팀 전처리 경로(대체): 원본이 없으면 팀이 엑셀로 정리한 data/courses_latest.csv('검색용_통합' 시트)를 씁니다.
//     node scripts/convert-courses.mjs --team 으로 강제로 고를 수도 있습니다.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { SOURCES, parseCSV, runPipeline, buildCourses, finalizeCourses, OFFICIAL_TARGET } from "./lib/raw-pipeline.mjs";

const sha = (buf) => createHash("sha256").update(buf).digest("hex");
const OFFICIAL_BASIS = `센터 강좌안내 대상 '${OFFICIAL_TARGET.text}'(청소년은 13세부터로 환산)`;
const SRC_CSV = "data/courses_latest.csv", SRC_XLSX = "data/강좌_전처리_최신.xlsx", RAW_DIR = "data/raw", DESC_FILE = "data/course-descs.json";
const DATASETS = [
  { id: "15101610", name: "한국체육산업개발_올림픽수영장 강좌정보" },
  { id: "15110953", name: "한국체육산업개발_올림픽공원스포츠센터 강좌정보" },
  { id: "15114776", name: "한국체육산업개발_일산스포츠센터 강좌정보" },
  { id: "15118652", name: "한국체육산업개발_분당스포츠센터 강좌정보" },
  { id: "15147992", name: "한국체육산업개발_강좌설명", note: "종목 안내 문구·링크 연결" },
];

// 원본 파일은 EUC-KR(공공데이터포털 기본)이거나, 엑셀에서 다시 저장했다면 UTF-8일 수 있습니다.
function decode(buf) {
  try { return new TextDecoder("utf-8", { fatal: true }).decode(buf); }
  catch { return new TextDecoder("euc-kr").decode(buf); }
}

function rawPath() {
  const texts = {}, files = [];
  for (const s of SOURCES) {
    const buf = readFileSync(`${RAW_DIR}/${s.file}`);
    texts[s.pk] = decode(buf);
    files.push({ name: `${RAW_DIR}/${s.file}`, sha256: sha(buf), dataset: s.pk });
  }
  // 기준일: 내려받은 날(data/raw/asof.txt). 같은 파일·같은 기준일이면 결과가 항상 같습니다.
  const asOf = existsSync(`${RAW_DIR}/asof.txt`) ? readFileSync(`${RAW_DIR}/asof.txt`, "utf8").trim() : new Date().toISOString().slice(0, 10);
  const { rows, stats } = runPipeline(texts, new Date(`${asOf}T00:00:00`));
  const descs = existsSync(DESC_FILE) ? JSON.parse(readFileSync(DESC_FILE, "utf8")) : {};
  const { courses, rawRows, split } = buildCourses(rows, descs);
  const months = {};
  for (const s of SOURCES) { const b = stats.base[s.facility]; if (b && (!months[s.center] || b > months[s.center])) months[s.center] = b; }
  for (const f of files) f.rows = stats.rawRows[SOURCES.find((s) => s.pk === f.dataset).facility];
  const byCenter = {}; courses.forEach((c) => (byCenter[c.center] = (byCenter[c.center] || 0) + 1));
  const rawTotal = Object.values(stats.rawRows).reduce((a, b) => a + b, 0);
  return {
    courses, rawRows, descs, months, files, source: "공공데이터포털 원본 CSV 4개",
    pipeline: { mode: "raw", asOf, rawRows: stats.rawRows, rawTotal, dropped: stats.dropped, base: stats.base, kept: rows.length, splitFreeDays: split, courses: courses.length, byCenter },
  };
}

const CENTER = { 올림픽공원: "olympic", 일산: "ilsan", 분당: "bundang" };
const FACILITY = { 올림픽수영장: "올림픽수영장", 올림픽공원스포츠센터: "올림픽공원스포츠센터", 일산올림픽스포츠센터: "일산스포츠센터", 분당올림픽스포츠센터: "분당스포츠센터" };
const DAYS = ["월", "화", "수", "목", "금", "토", "일"];
const LEVEL_NUM = { 1: "초급", 2: "초급", 3: "중급", 4: "고급", 5: "고급" };
const LEVEL_WORDS = [[/신기초|왕초보|기초|입문/, 1], [/초급/, 2], [/중급/, 3], [/상급|교정|고급/, 4], [/연수|마스터/, 5]];
const AGE_BASIS = {
  "수강대상(기본값)": "수강대상 원문 기준",
  "강좌명(출생연도)": "강좌명의 출생연도에서 계산",
  "강좌명(나이)": "강좌명의 나이 표기에서 추출",
  "강좌명(학년)": "강좌명의 학년에서 추정",
  "강좌명(어린이)": "강좌명 '어린이'에서 추정",
  "강좌명(실버, 55세 가정)": "강좌명 '실버'에서 55세 이상으로 가정",
  "강좌명(청소년)": "강좌명 '청소년'에서 추정",
  "정보없음": "나이 정보 없음 · 센터 확인 필요",
};
// 강습 + 특정 요일 자유수영이 붙은 강좌: '(토.자유수영)' → 그 요일은 강습이 아니라 자유수영
const FREE_DAY = /\(([월화수목금토일](?:[·.,]?[월화수목금토일])*)\.?\s*자유수영\)/;
const GENERIC = /방학특강|쥬니어특강|쥬니어기타|올림픽주니어|특별강습|^$/;
const SPORT_FIX = [
  [/^수영(단기속성|소수정예| 지상훈련)?$/, "수영"], [/^탁구단기속성$/, "탁구"], [/^배드민턴 단기속성$/, "배드민턴"],
  [/^기구필라테스\(.*\)$/, "기구필라테스"], [/^S\.?N\.?P\.?E$/i, "SNPE"], [/^아쿠아워킹&조깅$/, "아쿠아워킹"],
  [/^점핑트램폴린$/, "트램폴린"], [/^바디 트레이닝$/, "바디트레이닝"],
];
const NAME_SPORTS = ["수영", "트램폴린", "농구", "축구", "클라이밍", "발레", "줌바", "요가", "필라테스", "탁구", "배드민턴", "스케이트", "골프", "테니스", "검도", "줄넘기", "댄스"];
const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const truthy = (v) => v === "TRUE" || v === "True" || v === "1";

function sportOf(r) {
  let s = r["종목_원본"];
  if (GENERIC.test(s)) {
    const hit = NAME_SPORTS.find((k) => r["강좌명"].includes(k));
    s = hit === "클라이밍" ? "스포츠클라이밍" : hit === "축구" ? "실내축구" : hit || r["종목분류"] || "기타";
  }
  if (s === "빙상") return "스케이트";
  for (const [re, to] of SPORT_FIX) if (re.test(s)) return to;
  return s;
}


function teamPath() {
  const csvText = readFileSync(SRC_CSV, "utf8");
  const rows = parseCSV(csvText);
  // 필수 열이 빠진 파일이면 바로 멈춥니다(조용히 잘못 변환하지 않도록).
  const REQUIRED = ["센터", "검색그룹", "강좌ID", "수강월", "종목_원본", "강좌명", "나이_최소", "나이_최대", "나이_근거", "레벨", "레벨_최소", "레벨_최대",
    "요일_월", "요일_토", "시작시간", "종료시간", "정원", "수강료", "기간종료", "개인레슨", "폐강표시", "수강대상_원본"];
  const missing = REQUIRED.filter((h) => !(h in (rows[0] || {})));
  if (missing.length) { console.error("필수 열이 없습니다:", missing.join(", ")); process.exit(1); }

  const rawRows = {};
  const out = [], descs = {}, months = {};
  let split = 0;
  const seenId = {};
  const drop = {};
  for (const r of rows) {
    const center = CENTER[r["검색그룹"]];
    const days = DAYS.filter((d) => r[`요일_${d}`] === "1" || truthy(r[`요일_${d}`]));
    const why = !center ? "센터 구분 없음" : !days.length ? "요일 정보 없음"
      : !/^\d\d:\d\d$/.test(r["시작시간"]) || !/^\d\d:\d\d$/.test(r["종료시간"]) ? "시간 형식 오류"
      : r["시작시간"] === r["종료시간"] && !(Number(r["수업분"]) > 0) ? "시작·종료 시각이 같음"
      : /임직원/.test(r["강좌명"]) ? "임직원 전용 강좌"
      : r["수강료"] === "" ? "수강료 없음" : truthy(r["폐강표시"]) ? "폐강·미운영 표시" : "";
    if (why) { drop[why] = (drop[why] || 0) + 1; continue; }
    const start = r["시작시간"], end = r["종료시간"];
    const mins = Number(r["수업분"]) || Math.max(0, toMin(end) - toMin(start));
    let lmin = Number(r["레벨_최소"]) || null, lmax = Number(r["레벨_최대"]) || lmin;
    let levelBasis = lmin ? `원본 표기 '${r["레벨"]}'` : "레벨 미표기";
    if (!lmin) {
      // 원본 레벨이 '자유이용'·'미표기'여도 강좌명에 반 이름이 있으면 다시 뽑습니다. (예: '09시 연수A(…)(토.자유수영)')
      const hit = LEVEL_WORDS.find(([re]) => re.test(r["강좌명"]));
      if (hit) { lmin = lmax = hit[1]; levelBasis = `강좌명의 '${r["강좌명"].match(hit[0])[0]}'에서 추정`; }
    }
    const freeUse = (r["레벨"] === "자유이용" || r["시간대"].startsWith("자유이용") || /^[^(]*자유(수영|이용)/.test(r["강좌명"])) && !LEVEL_WORDS.some(([re]) => re.test(r["강좌명"]));
    const flexible = freeUse && mins >= 120;
    const cap = Number(r["정원"]) || 0;
    const personal = truthy(r["개인레슨"]);
    const type = personal ? "개인" : freeUse ? "자유이용" : cap > 0 && cap <= 6 ? "소수정예" : "단체";
    const levels = lmin ? [...new Set([lmin, lmax].map((n) => LEVEL_NUM[n]))] : [];
    const sport = sportOf(r);
    const descKey = r["강좌설명"] ? `${center}|${sport}` : null;
    if (descKey && !descs[descKey]) descs[descKey] = { text: r["강좌설명"], link: r["설명링크"] || "" };
    let ageKnown = r["나이_근거"] !== "정보없음" && r["나이_최소"] !== "";
    // 올림픽공원스포츠센터는 원본 수강대상이 비어 있어 센터 강좌안내의 대상('성인 및 청소년')을 씁니다.
    const official = !ageKnown && (FACILITY[r["센터"]] || r["센터"]) === OFFICIAL_TARGET.facility;
    const base = r["강좌ID"];
    seenId[base] = (seenId[base] || 0) + 1;
    const month = (r["수강월"] || "").slice(0, 7);
    if (month) months[center] = !months[center] || month > months[center] ? month : months[center];
    rawRows[r["센터"] + "|" + base + "|" + start + "|" + r["강좌명"]] = Object.fromEntries(Object.entries(r).filter(([k]) => k !== "강좌설명"));
    const course = {
      id: seenId[base] > 1 ? `${base}-${seenId[base]}` : base,
      code: base,
      center,
      facility: FACILITY[r["센터"]] || r["센터"],
      sport,
      group: r["종목분류"],
      name: r["강좌명"],
      level: levels.length === 1 ? levels[0] : levels.length ? levels.join("~") : "전체",
      levels: levels.length ? (lmin <= 2 && lmax >= 4 ? ["초급", "중급", "고급"] : levels) : [],
      type,
      days,
      optDays: r["선택요일"] ? r["선택요일"].split(",") : [],
      start,
      dur: flexible ? 50 : mins,
      windowEnd: flexible ? end : null,
      flexible,
      cap,
      price: Number(r["수강료"]) || 0,
      // 나이 정보가 없는 강좌는 성인 강좌(19세 이상)로 봅니다. 어린이에게 성인반을 추천하지 않기 위함이며, 화면에는 '제한 정보 없음'으로 표시합니다.
      minAge: official ? OFFICIAL_TARGET.range[0] : ageKnown ? Number(r["나이_최소"]) : 19,
      maxAge: ageKnown && r["나이_최대"] !== "" ? Number(r["나이_최대"]) : 120,
      ageKnown: ageKnown || official,
      ageBasis: official ? OFFICIAL_BASIS : AGE_BASIS[r["나이_근거"]] || r["나이_근거"],
      levelBasis,
      gender: truthy(r["여성전용"]) ? "여" : "무관",
      target: r["수강대상_원본"],
      month,
      periodEnd: r["기간종료"] && !r["기간종료"].startsWith("2099") ? r["기간종료"].slice(0, 10) : "",
      desc: descKey,
      link: r["설명링크"] || "",
      // 원본 그대로 (추천 근거 '원본 데이터 보기'용)
      rawKey: r["센터"] + "|" + base + "|" + start + "|" + r["강좌명"],
      raw: {
        센터: r["센터"], 강좌ID: base, 수강월: r["수강월"], 종목: r["종목_원본"], 강좌명: r["강좌명"],
        수강대상: r["수강대상_원본"], 레벨: r["레벨"], 요일: r["요일"], 선택요일: r["선택요일"],
        시간: `${start}~${end}`, 정원: r["정원"], 수강료: r["수강료"], 기간: [r["기간시작"], r["기간종료"]].filter(Boolean).join(" ~ "),
      },
    };
    // '(토.자유수영)'처럼 강습에 딸린 자유수영 요일은 그 강좌를 등록해야 쓸 수 있어 따로 추천하지 않습니다.
    // 강습 요일에서는 빼고, 강좌에 '토요일 자유수영 포함'으로 적어 둡니다.
    const fm = r["강좌명"].match(FREE_DAY);
    const freeDays = fm ? days.filter((d) => fm[1].includes(d)) : [];
    if (freeDays.length && freeDays.length < days.length) {
      out.push({ ...course, days: days.filter((d) => !freeDays.includes(d)), freeNote: `${freeDays.join("·")}요일 자유수영 포함` });
      split++;
    } else out.push(course);
  }
  // 센터의 최신 수강월보다 먼저 끝난 회차(예: 8월 31일 종료)는 지난 강좌라 뺍니다.
  const ended = (c) => c.periodEnd && c.periodEnd < `${months[c.center]}-01`;
  const current = out.filter((c) => !ended(c));
  const endedRows = new Set(out.filter(ended).map((c) => c.code + c.start + c.name)).size;
  if (endedRows) drop["최신 수강월 전에 끝난 회차"] = endedRows;
  out.length = 0; out.push(...current);
  const by = {}; out.forEach((c) => (by[c.center] = (by[c.center] || 0) + 1));
    // 처리 단계 숫자 (splitFreeDays: 강습 요일에서 딸린 자유수영 요일을 뺀 강좌 수) — 소개 페이지와 테스트에서 씁니다. 원본 행 수는 엑셀 '요약' 시트의 값입니다.
  const pipeline = {
    mode: "team",
    rawRows: { 올림픽수영장: 7133, 올림픽공원스포츠센터: 2137, 일산: 17146, 분당: 12951 },
    sheetRows: rows.length,
    dropped: drop,
    splitFreeDays: split,
    courses: out.length,
    byCenter: by,
  };
  const files = [
    { name: SRC_CSV, sha256: sha(Buffer.from(csvText)), rows: rows.length },
    ...(existsSync(SRC_XLSX) ? [{ name: SRC_XLSX, sha256: sha(readFileSync(SRC_XLSX)) }] : []),
  ];
  // 강좌설명(15147992) 연결 결과는 원본 경로에서도 쓰도록 따로 저장해 둡니다.
  writeFileSync(DESC_FILE, JSON.stringify(Object.fromEntries(Object.entries(descs).sort()), null, 1));
  return { courses: out, rawRows, descs, months, files, pipeline, source: "강좌_전처리_최신.xlsx · 검색용_통합" };
}

const haveRaw = SOURCES.every((s) => existsSync(`${RAW_DIR}/${s.file}`));
const useRaw = haveRaw && !process.argv.includes("--team");
if (!useRaw) console.log(haveRaw ? "--team: 팀 전처리 파일로 변환합니다." : `원본 CSV가 ${RAW_DIR}/ 에 없어 팀 전처리 파일(${SRC_CSV})로 변환합니다. 원본부터 하려면: npm run fetch-data`);
const r = useRaw ? rawPath() : teamPath();
finalizeCourses(r.courses);
const lv = { labeled: 0, none: 0, unknown: 0 };
r.courses.forEach((c) => lv[c.levelKind]++);
r.pipeline.levelKinds = lv;
r.pipeline.ageUnknown = r.courses.filter((c) => !c.ageKnown).length;
const meta = { datasets: DATASETS, files: r.files };
const keep = new Set(r.courses.map((c) => c.rawKey));
mkdirSync("public/data", { recursive: true });
writeFileSync("public/data/raw-rows.json", JSON.stringify(Object.fromEntries(Object.entries(r.rawRows).filter(([k]) => keep.has(k)))));
writeFileSync("src/data/courses.json", JSON.stringify({ courses: r.courses, descs: r.descs, months: r.months, pipeline: r.pipeline, meta, source: r.source }));
console.log(`[${r.pipeline.mode === "raw" ? "원본" : "팀 전처리"}] 강좌 ${r.courses.length}개 저장`, r.pipeline, "기준월", r.months);
