// 공공데이터포털 원본 CSV(4개 시설) → 추천용 강좌 목록. 브라우저와 Node 어디서나 돌아가는 순수 함수만 둡니다.
// 규칙은 '데이터 출처' 페이지의 전처리 규칙 표와 같습니다. 바꾸면 tests/pipeline.test.mjs 도 함께 확인하세요.

export const SOURCES = [
  { pk: "15101610", file: "olympic-pool.csv", facility: "올림픽수영장", center: "olympic" },
  { pk: "15110953", file: "olympic-sports.csv", facility: "올림픽공원스포츠센터", center: "olympic" },
  { pk: "15114776", file: "ilsan.csv", facility: "일산스포츠센터", center: "ilsan" },
  { pk: "15118652", file: "bundang.csv", facility: "분당스포츠센터", center: "bundang" },
];

const DAYS = ["월", "화", "수", "목", "금", "토", "일"];
const pick = (r, ...keys) => { for (const k of keys) if (r[k] != null && r[k] !== "") return String(r[k]).trim(); return ""; };
const ym = (s) => (/^(19|20)\d\d-\d\d/.test(s || "") ? s.slice(0, 7) : "");
export const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const addMonths = (m, k) => { let [y, mo] = m.split("-").map(Number); mo += k; while (mo < 1) { mo += 12; y--; } while (mo > 12) { mo -= 12; y++; } return `${y}-${String(mo).padStart(2, "0")}`; };

export function parseCSV(text) {
  const rows = []; let row = [], cell = "", q = false;
  text = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}

/* ---------- 1. 시설마다 다른 열 이름을 하나로 ---------- */
export function normalizeRow(r, src) {
  const time = pick(r, "시작종료시간", "수강시간").replace(/\s/g, "");
  const [start = "", end = ""] = time.split(/[~-]/);
  const dayText = pick(r, "요일", "수강요일");
  const days = [], optDays = [];
  for (const part of dayText.split(",")) {
    const opt = /\(/.test(part);
    const d = part.replace(/[()방\s]/g, "");
    if (DAYS.includes(d)) (opt ? optDays : days).push(d);
  }
  // 수영장 원본은 '시작일자'에 기간 문자열, '종료일자'에 실제 시작일이 들어 있어 기간 문자열을 우선 씁니다.
  const period = pick(r, "시작종료일자", "시작일자");
  let periodStart = pick(r, "기간시작일", "수강시작일"), periodEnd = pick(r, "기간종료일", "수강종료일");
  if (/~/.test(period)) [periodStart, periodEnd] = period.split("~").map((s) => s.trim());
  return {
    src: src.pk, facility: src.facility, center: src.center,
    code: pick(r, "강좌번호", "강좌일련번호"),
    // 수강월: 기간 시작일 기준. 일산 원본의 '시작월'은 연도가 어긋난 값(예: 기간 2023-01인데 시작월 2026-01)이 많아 쓰지 않습니다.
    month: ym(periodStart) || ym(pick(r, "시작월", "수강월")),
    monthField: ym(pick(r, "시작월", "수강월")),
    sport0: pick(r, "강좌코드명", "종목"),
    name: pick(r, "강좌명").replace(/\s+/g, " "),
    start, end, days, optDays,
    cap: Number(pick(r, "정원")) || 0,
    priceText: pick(r, "강좌금액", "수강금액", "수강료"),
    target: pick(r, "강습반", "수강대상"),
    periodStart, periodEnd,
    link: pick(r, "링크주소"),
    raw: r,
  };
}

/* ---------- 2. 쓸 수 없는 행 걸러 내기 (사유별로 셉니다) ---------- */
const CLOSED = /폐강|미운영|등록\s*불가|일시\s*중지|운영\s*중지|모집\s*중지/;
export function invalidReason(x) {
  if (!x.month) return "수강월 오류";
  if (!/^\d\d:\d\d$/.test(x.start) || !/^\d\d:\d\d$/.test(x.end)) return "시간 형식 오류";
  if (toMin(x.end) <= toMin(x.start)) return "시작·종료 시각이 같거나 거꾸로";
  if (!x.days.length) return "요일 정보 없음";
  if (!/^\d+$/.test(x.priceText.replace(/,/g, ""))) return "수강료 오류";
  if (CLOSED.test(x.name)) return "폐강·미운영 표시";
  if (/임직원/.test(x.name)) return "임직원 전용 강좌";
  return "";
}

/* ---------- 3. 지금 운영 중인 강좌만 (같은 강좌는 가장 최근 회차 한 줄) ---------- */
// 기준월: 시설별 최신 수강월(다음 달 접수분까지, 그 이후 날짜의 오입력은 제외).
// 같은 강좌(강좌번호·강좌명·시간·요일)는 가장 최근 회차 한 줄만 남기고,
// 그 회차가 기준월 이전에 끝났거나 12개월보다 오래됐으면 지금 운영 중이 아닌 것으로 봅니다.
export function currentCourses(rows, src, today = new Date()) {
  const cap = addMonths(`${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`, 1);
  const base = rows.map((x) => x.month).filter((m) => m <= cap).sort().at(-1);
  const groups = new Map();
  let future = 0;
  for (const x of rows) {
    if (x.month > cap) { future++; continue; }
    const key = [x.code, x.name, x.start, x.end, x.days.join("")].join("|");
    const cur = groups.get(key);
    if (!cur || x.month > cur.month) groups.set(key, x);
  }
  const keep = [];
  let old = 0;
  for (const x of groups.values()) {
    const endOk = !x.periodEnd || x.periodEnd >= `${base}-01`;
    if (endOk && x.month >= addMonths(base, -11)) keep.push(x); else old++;
  }
  return { keep, base, dropped: { "같은 강좌의 이전 회차": rows.length - future - groups.size, "지난 강좌(기준월 전에 종료)": old, ...(future ? { "기준월 이후 날짜 오입력": future } : {}) } };
}

/* ---------- 4. 나이: 원문에 적힌 것만, 근거와 함께 ---------- */
const TARGET_AGE = {
  "성인남여": [19, 120], "성인여성": [19, 120], "성인": [19, 120], "주부": [19, 120],
  "성인남여및청소년": [13, 120], "청소년": [13, 18], "청소년(여)": [13, 18],
  "어린이": [7, 12], "유아": [4, 6], "어린이/성인": [7, 120],
};
// 올림픽공원스포츠센터는 원본에 수강대상이 비어 있어 센터 '강좌안내' 페이지의 대상(성인 및 청소년)을 씁니다.
export const OFFICIAL_TARGET = { facility: "올림픽공원스포츠센터", text: "성인 및 청소년", range: [13, 120] };

export function ageOf(x) {
  const n = x.name, year = Number(x.month.slice(0, 4));
  const by = (a) => (a < 100 ? (a <= (year % 100) + 1 ? 2000 + a : 1900 + a) : a);
  let m = n.match(/(\d{2,4})\s*년?\s*[~∼-]\s*(\d{2,4})\s*년생/);
  if (m) { const a = year - by(Number(m[1])), b = year - by(Number(m[2])); return { min: Math.min(a, b), max: Math.max(a, b), basis: `강좌명 '${m[0]}'(출생연도)` }; }
  m = n.match(/(\d{1,2})\s*세\s*(이상|↑)/);
  if (m) return { min: Number(m[1]), max: 120, basis: `강좌명 '${m[0]}'` };
  m = n.match(/(\d{1,2})\s*[~∼-]\s*(\d{1,2})\s*세/);
  if (m) return { min: Number(m[1]), max: Number(m[2]), basis: `강좌명 '${m[0]}'` };
  m = n.match(/(\d{2,4})\s*년생\s*(이상|이전)?/);
  if (m && !/\d\s*년\s*[~∼-]/.test(n)) { const a = year - by(Number(m[1])); return { min: a, max: m[2] ? 120 : a, basis: `강좌명 '${m[0]}'(출생연도)` }; }
  m = n.match(/초\s*(?:등)?\s*(\d)\s*(?:학년)?\s*[~∼-]\s*(\d)?/);
  if (m) { const a = Number(m[1]) + 6, b = m[2] ? Number(m[2]) + 6 : 12; return { min: a, max: b, basis: `강좌명 '${m[0]}'(학년)` }; }
  m = n.match(/초\s*(?:등)?\s*(\d)\s*(?:학년)?\s*이상/);
  if (m) return { min: Number(m[1]) + 6, max: 18, basis: `강좌명 '${m[0]}'(학년)` };
  if (/실버|시니어|어르신/.test(n)) return { min: 55, max: 120, basis: "강좌명 '실버/시니어'(55세 이상으로 환산)" };
  if (/유아|키즈/.test(n)) return { min: 4, max: 6, basis: "강좌명 '유아'" };
  if (/어린이|초등|주니어/.test(n)) return { min: 7, max: 12, basis: "강좌명 '어린이·초등'" };
  if (/청소년|중고생|중·고/.test(n)) return { min: 13, max: 18, basis: "강좌명 '청소년'" };
  if (/성인/.test(n)) return { min: 19, max: 120, basis: "강좌명 '성인'" };
  if (x.target && TARGET_AGE[x.target]) { const [a, b] = TARGET_AGE[x.target]; return { min: a, max: b, basis: `수강대상 '${x.target}'` }; }
  if (x.facility === OFFICIAL_TARGET.facility && !x.target) { const [a, b] = OFFICIAL_TARGET.range; return { min: a, max: b, basis: `센터 강좌안내 '${OFFICIAL_TARGET.text}'(청소년은 13세부터로 환산)` }; }
  return { min: 19, max: 120, basis: "나이 정보 없음 · 19세 이상으로 간주", unknown: true };
}

/* ---------- 5. 레벨: 원문 반 이름에서만 ---------- */
const LEVEL_WORDS = [[/신기초|왕초보|기초|입문/, 1], [/초급/, 2], [/중급/, 3], [/상급|교정|고급/, 4], [/연수|마스터/, 5]];
const LEVEL_NUM = { 1: "초급", 2: "초급", 3: "중급", 4: "고급", 5: "고급" };
export function levelOf(x) {
  const hits = LEVEL_WORDS.filter(([re]) => re.test(x.name)).map(([re, n]) => ({ n, w: x.name.match(re)[0] }));
  if (!hits.length) return null;
  const lo = Math.min(...hits.map((h) => h.n)), hi = Math.max(...hits.map((h) => h.n));
  const levels = [...new Set([LEVEL_NUM[lo], LEVEL_NUM[hi]])];
  return { levels: lo <= 2 && hi >= 4 ? ["초급", "중급", "고급"] : levels, basis: `강좌명 '${hits.map((h) => h.w).join("·")}'` };
}

/* ---------- 6. 종목 이름 정리 ---------- */
const GENERIC = /방학특강|쥬니어특강|쥬니어기타|올림픽주니어|특별강습|특강/;
const NAME_SPORTS = ["수영", "트램폴린", "농구", "축구", "클라이밍", "발레", "줌바", "요가", "필라테스", "탁구", "배드민턴", "스케이트", "골프", "테니스", "검도", "줄넘기", "댄스"];
const SPORT_FIX = [
  [/^수영(단기속성|소수정예| 지상훈련)?$/, "수영"], [/^탁구단기속성$/, "탁구"], [/^배드민턴 ?단기속성$/, "배드민턴"],
  [/^기구필라테스\(.*\)$/, "기구필라테스"], [/^S\.?N\.?P\.?E$/i, "SNPE"], [/^아쿠아워킹&조깅$/, "아쿠아워킹"],
  [/^점핑트램폴린$/, "트램폴린"], [/^바디 트레이닝$/, "바디트레이닝"], [/^빙상$/, "스케이트"],
];
export function sportOf(x) {
  let s = x.sport0;
  if (!s || GENERIC.test(s)) {
    const hit = NAME_SPORTS.find((k) => x.name.includes(k));
    s = hit === "클라이밍" ? "스포츠클라이밍" : hit === "축구" ? "실내축구" : hit || s || "기타";
  }
  for (const [re, to] of SPORT_FIX) if (re.test(s)) return to;
  return s;
}

/* ---------- 7. 전체 실행 ---------- */
export function runPipeline(textsByPk, today = new Date()) {
  const stats = { rawRows: {}, dropped: {}, base: {} };
  const out = [];
  for (const src of SOURCES) {
    const text = textsByPk[src.pk];
    if (text == null) throw new Error(`원본 파일이 없습니다: ${src.pk} ${src.file}`);
    const rows = parseCSV(text).map((r) => normalizeRow(r, src));
    stats.rawRows[src.facility] = rows.length;
    const ok = [];
    for (const x of rows) {
      const why = invalidReason(x);
      if (why) stats.dropped[why] = (stats.dropped[why] || 0) + 1; else ok.push(x);
    }
    const cur = currentCourses(ok, src, today);
    stats.base[src.facility] = cur.base;
    for (const [k, v] of Object.entries(cur.dropped)) stats.dropped[k] = (stats.dropped[k] || 0) + v;
    out.push(...cur.keep);
  }
  return { rows: out, stats };
}

/* ---------- 8. 추천용 강좌 객체 만들기 (원본 경로) ---------- */
// '(토.자유수영)'처럼 강습에 딸린 자유수영 요일
export const FREE_DAY = /\(([월화수목금토일](?:[·.,]?[월화수목금토일])*)\.?\s*자유수영\)/;
// 강좌번호가 없는 시설이 있어, 시설·강좌명·시간·요일로 짧은 고정 ID를 만듭니다(같은 원본이면 항상 같은 ID).
function stableId(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }

export function buildCourses(rows, descs = {}) {
  const out = [], rawRows = {};
  let split = 0;
  const seen = {};
  for (const x of rows) {
    const sport = sportOf(x), age = ageOf(x), lv = levelOf(x);
    const mins = toMin(x.end) - toMin(x.start);
    const freeUse = !lv && /^[^(]*자유(수영|이용)/.test(x.name);
    const flexible = freeUse && mins >= 120;
    const personal = /개인레슨|1\s*:\s*1|\bPT\b/i.test(x.name) || (x.cap > 0 && x.cap <= 2);
    const type = personal ? "개인" : freeUse ? "자유이용" : x.cap > 0 && x.cap <= 6 ? "소수정예" : "단체";
    const levels = lv ? lv.levels : [];
    const key = `${x.facility}|${x.code}|${x.name}|${x.start}|${x.end}|${x.days.join("")}`;
    let id = (x.code || x.src.slice(-3)) + "-" + stableId(key).slice(0, 5);
    seen[id] = (seen[id] || 0) + 1;
    if (seen[id] > 1) id += `-${seen[id]}`;
    const descKey = descs[`${x.center}|${sport}`] ? `${x.center}|${sport}` : null;
    rawRows[id] = { 시설: x.facility, 데이터셋: x.src, ...x.raw };
    const end9999 = /^(9999|2099)/.test(x.periodEnd);
    const course = {
      id, code: x.code || id, center: x.center, facility: x.facility, sport, group: sport,
      name: x.name,
      level: levels.length === 1 ? levels[0] : levels.length ? `${levels[0]}~${levels.at(-1)}` : "전체",
      levels, type, days: x.days, optDays: x.optDays, start: x.start,
      dur: flexible ? 50 : mins, windowEnd: flexible ? x.end : null, flexible,
      cap: x.cap, price: Number(x.priceText.replace(/,/g, "")) || 0,
      minAge: age.min, maxAge: age.max, ageKnown: !age.unknown, ageBasis: age.basis,
      levelBasis: lv ? lv.basis : freeUse ? "자유이용(레벨 구분 없음)" : "레벨 미표기",
      gender: /여성|여자|주부|\(여\)/.test(x.name) || /여성|\(여\)/.test(x.target) ? "여" : "무관",
      target: x.target, month: x.month,
      periodEnd: x.periodEnd && !end9999 ? x.periodEnd.slice(0, 10) : "",
      desc: descKey, link: descKey ? descs[descKey].link || "" : "",
      applyUrl: x.link || "",
      rawKey: id,
      raw: { 시설: x.facility, 수강월: x.month, 종목: x.sport0, 강좌명: x.name, 수강대상: x.target, 요일: [...x.days, ...x.optDays.map((d) => `(${d})`)].join(","),
        시간: `${x.start}~${x.end}`, 정원: String(x.cap), 수강료: x.priceText, 기간: [x.periodStart, x.periodEnd].filter(Boolean).join(" ~ ") },
    };
    const fm = x.name.match(FREE_DAY);
    const freeDays = fm ? x.days.filter((d) => fm[1].includes(d)) : [];
    if (freeDays.length && freeDays.length < x.days.length) {
      out.push({ ...course, days: x.days.filter((d) => !freeDays.includes(d)), freeNote: `${freeDays.join("·")}요일 자유수영 포함` });
      split++;
    } else out.push(course);
  }
  return { courses: out, rawRows, split };
}

/* ---------- 9. 두 경로 공통 마무리 ---------- */
// 레벨이 비어 있는 강좌를 두 가지로 나눕니다.
//  - none   : 이 센터의 같은 종목에 레벨별 반이 아예 없음(예: 요가) 또는 자유이용 → 레벨 조건과 무관하게 추천
//  - unknown: 같은 종목에 레벨별 반이 있는데 이 강좌만 표기가 없음 → 레벨을 고른 구성원에게는 '미표기 포함'을 켰을 때만 추천
export function finalizeCourses(courses) {
  const labeled = new Set(courses.filter((c) => c.levels.length).map((c) => `${c.center}|${c.sport}`));
  for (const c of courses) {
    if (c.levels.length) { c.levelKind = "labeled"; continue; }
    if (c.type === "자유이용" || !labeled.has(`${c.center}|${c.sport}`)) {
      c.levelKind = "none";
      c.levelBasis = c.type === "자유이용" ? "자유이용(레벨 구분 없음)" : "이 센터의 같은 종목에 레벨별 반이 없음";
    } else {
      c.levelKind = "unknown";
      c.levelBasis = "레벨 미표기(같은 종목에 레벨별 반이 있음)";
    }
  }
  return courses;
}
