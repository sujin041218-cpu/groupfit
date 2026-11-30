// 원본 CSV → 강좌 규칙 확인. 실제 공공데이터 4개 파일과 같은 열 이름·값 형식으로 만든 작은 예시로 돌립니다.
import test from "node:test";
import assert from "node:assert/strict";
import { parseCSV, normalizeRow, invalidReason, currentCourses, ageOf, levelOf, runPipeline, buildCourses, finalizeCourses, SOURCES } from "../scripts/lib/raw-pipeline.mjs";

const TODAY = new Date("2026-11-25T00:00:00");
const src = (pk) => SOURCES.find((s) => s.pk === pk);
const csv = (head, rows) => [head.join(","), ...rows.map((r) => r.map((v) => (/[,"]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)).join(","))].join("\r\n");

// 올림픽수영장(15101610): 시작일자에 기간 문자열, 종료일자에 실제 시작일
const POOL = csv(["일련번호", "강좌번호", "강좌서브번호", "시작월", "강좌코드명", "강좌명", "시작종료시간", "정원", "요일", "강습반", "강좌금액", "시작일자", "종료일자", "링크주소"], [
  ["1", "1001", "1", "2026-10", "수영", "10시 초급A", "10:00~10:50", "20", "화,목,(토)", "성인남여", "70,000", "2026-10-01~2026-10-31", "2026-10-01", ""],
  ["2", "1001", "1", "2026-11", "수영", "10시 초급A", "10:00~10:50", "20", "화,목,(토)", "성인남여", "70,000", "2026-11-01~2026-11-30", "2026-11-01", ""],
  ["3", "1002", "1", "2026-11", "수영", "11시 연수반(토.자유수영)", "11:00~11:50", "25", "화,목,토", "성인남여", "80000", "2026-11-01~2026-11-30", "2026-11-01", ""],
  ["4", "1003", "1", "2026-11", "수영", "12시 중급 폐강", "12:00~12:50", "20", "월,수", "성인남여", "70000", "2026-11-01~2026-11-30", "2026-11-01", ""],
  ["5", "1004", "1", "2026-11", "수영", "임직원 수영", "07:00~07:50", "20", "월,수", "성인남여", "0", "2026-11-01~2026-11-30", "2026-11-01", ""],
]);
// 올림픽공원스포츠센터(15110953): 수강대상이 비어 있음
const SPORTS = csv(["수강월", "종목", "강좌명", "수강시간", "정원", "수강요일", "수강대상", "수강금액", "수강시작일", "수강종료일"], [
  ["2026-11", "필라테스", "필라테스 A", "19:00-19:50", "12", "월,수", "", "120000", "2026-11-01", "2026-11-30"],
  ["2026-11", "요가", "요가", "10:00-10:50", "20", "화,목", "", "", "2026-11-01", "2026-11-30"],
]);
// 일산(15114776): '시작월'의 연도가 기간과 어긋남 → 기간 시작일을 씁니다
const ILSAN = csv(["시작월", "강좌코드명", "강좌명", "시작종료시간", "정원", "요일", "강습반", "강좌금액", "시작종료일자", "링크주소"], [
  ["2026-01", "수영", "옛날 강좌", "09:00~09:50", "20", "월,수,금", "성인", "60000", "2023-01-01~2023-01-31", ""],
  ["2026-11", "농구", "초3~6 농구", "16:00~16:50", "15", "토", "어린이", "50000", "2026-11-01~9999-12-31", ""],
  ["2026-11", "수영", "수영(10~12년생)", "17:00~17:50", "15", "토", "청소년", "60000", "2026-11-01~9999-12-31", ""],
  ["2026-11", "수영", "시간 오류", "18:00~18:00", "15", "토", "성인", "60000", "2026-11-01~9999-12-31", ""],
]);
// 분당(15118652)
const BUNDANG = csv(["수강월", "종목", "강좌명", "시작종료시간", "정원", "수강요일", "수강대상", "수강료", "기간시작일", "기간종료일"], [
  ["2026-11", "아쿠아로빅", "아쿠아로빅 60세이상", "09:00-09:50", "30", "화,목", "성인남여", "50000", "2026-11-01", "2026-11-30"],
  ["2026-11", "수영", "수영 초급", "19:00-19:50", "20", "월,수", "성인남여", "65000", "2026-11-01", "2026-11-30"],
  ["2026-11", "수영", "수영 저녁반", "20:00-20:50", "20", "월,수", "성인남여", "65000", "2026-11-01", "2026-11-30"],
]);
const TEXTS = { 15101610: POOL, 15110953: SPORTS, 15114776: ILSAN, 15118652: BUNDANG };

test("CSV 읽기: 따옴표 안 쉼표('70,000')와 CRLF 줄바꿈", () => {
  const rows = parseCSV(POOL);
  assert.equal(rows.length, 5);
  assert.equal(rows[0]["강좌금액"], "70,000");
});

test("수강월은 기간 시작일 기준 (일산 '시작월' 연도 오류 무시)", () => {
  const x = normalizeRow(parseCSV(ILSAN)[0], src("15114776"));
  assert.equal(x.monthField, "2026-01");
  assert.equal(x.month, "2023-01");
});

test("수영장 원본: 기간 문자열·선택 요일 '(토)' 분리", () => {
  const x = normalizeRow(parseCSV(POOL)[0], src("15101610"));
  assert.deepEqual([x.periodStart, x.periodEnd], ["2026-10-01", "2026-10-31"]);
  assert.deepEqual(x.days, ["화", "목"]);
  assert.deepEqual(x.optDays, ["토"]);
});

test("제외 사유: 폐강·임직원·수강료 없음·시각 오류", () => {
  const why = (text, pk, i) => invalidReason(normalizeRow(parseCSV(text)[i], src(pk)));
  assert.equal(why(POOL, "15101610", 3), "폐강·미운영 표시");
  assert.equal(why(POOL, "15101610", 4), "임직원 전용 강좌");
  assert.equal(why(SPORTS, "15110953", 1), "수강료 오류");
  assert.equal(why(ILSAN, "15114776", 3), "시작·종료 시각이 같거나 거꾸로");
  assert.equal(why(BUNDANG, "15118652", 0), "");
});

test("같은 강좌는 가장 최근 회차만, 지난 강좌는 제외", () => {
  const rows = parseCSV(POOL).slice(0, 2).map((r) => normalizeRow(r, src("15101610")));
  const cur = currentCourses(rows, src("15101610"), TODAY);
  assert.equal(cur.keep.length, 1);
  assert.equal(cur.keep[0].month, "2026-11");
  assert.equal(cur.dropped["같은 강좌의 이전 회차"], 1);
  const il = parseCSV(ILSAN).slice(0, 2).map((r) => normalizeRow(r, src("15114776")));
  const c2 = currentCourses(il, src("15114776"), TODAY);
  assert.deepEqual(c2.keep.map((x) => x.name), ["초3~6 농구"]);
});

test("나이: 원문 표기에서만, 근거와 함께", () => {
  const row = (text, pk, i) => normalizeRow(parseCSV(text)[i], src(pk));
  assert.deepEqual(pick(ageOf(row(ILSAN, "15114776", 1))), [9, 12]); // 초3~6
  assert.deepEqual(pick(ageOf(row(ILSAN, "15114776", 2))), [14, 16]); // 2010~2012년생, 2026년 기준
  assert.deepEqual(pick(ageOf(row(BUNDANG, "15118652", 0))), [60, 120]); // 60세이상
  const off = ageOf(row(SPORTS, "15110953", 0));
  assert.deepEqual(pick(off), [13, 120]);
  assert.match(off.basis, /성인 및 청소년/);
  assert.equal(ageOf(row(BUNDANG, "15118652", 1)).basis, "수강대상 '성인남여'");
});
const pick = (a) => [a.min, a.max];

test("레벨: 반 이름 낱말에서만 (연수 = 고급, 없으면 null)", () => {
  assert.deepEqual(levelOf({ name: "10시 초급A" }).levels, ["초급"]);
  assert.deepEqual(levelOf({ name: "11시 연수반" }).levels, ["고급"]);
  assert.equal(levelOf({ name: "필라테스 A" }), null);
});

test("전체 실행: 사유별 개수가 원본 행 수와 맞고, 레벨 미표기를 두 종류로 나눈다", () => {
  const { rows, stats } = runPipeline(TEXTS, TODAY);
  const total = Object.values(stats.rawRows).reduce((a, b) => a + b, 0);
  const dropped = Object.values(stats.dropped).reduce((a, b) => a + b, 0);
  assert.equal(total, 14);
  assert.equal(total - dropped, rows.length);
  const { courses, rawRows } = buildCourses(rows);
  finalizeCourses(courses);
  const by = Object.fromEntries(courses.map((c) => [c.name, c]));
  // 자유수영 요일(토)은 강습 요일에서 빠짐
  assert.deepEqual(by["11시 연수반(토.자유수영)"].days, ["화", "목"]);
  assert.equal(by["11시 연수반(토.자유수영)"].freeNote, "토요일 자유수영 포함");
  // 분당 수영은 '초급' 반이 있으니 표기 없는 '저녁반'은 미표기(unknown), 올팍 필라테스는 레벨 구분 없음(none)
  assert.equal(by["수영 저녁반"].levelKind, "unknown");
  assert.equal(by["필라테스 A"].levelKind, "none");
  // 원본 행 전체가 그대로 남는다
  for (const c of courses) assert.equal(rawRows[c.rawKey].강좌명.replace(/\s+/g, " "), c.name);
  // 같은 입력이면 같은 ID
  assert.deepEqual(buildCourses(rows).courses.map((c) => c.id), courses.map((c) => c.id));
});
