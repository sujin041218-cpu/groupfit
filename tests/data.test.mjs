// 데이터 변환 결과 확인: node --import ./tests/register.mjs --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const load = () => JSON.parse(readFileSync("src/data/courses.json", "utf8"));

test("변환을 다시 돌려도 결과가 같다 (재현성)", () => {
  const before = readFileSync("src/data/courses.json", "utf8");
  execFileSync(process.execPath, ["scripts/convert-courses.mjs"], { stdio: "ignore" });
  assert.equal(readFileSync("src/data/courses.json", "utf8"), before);
});

test("처리 단계 숫자가 서로 맞는다", () => {
  const { pipeline: p, courses } = load();
  const dropped = Object.values(p.dropped).reduce((a, b) => a + b, 0);
  if (p.mode === "raw") {
    // 원본 경로: 원본 전체 − 제외(사유별) = 운영 중 강좌, 여기에 자유수영 요일 분리는 행 수를 바꾸지 않음
    assert.equal(p.rawTotal - dropped, p.kept);
    assert.equal(p.kept, p.courses);
  } else assert.equal(p.sheetRows - dropped, p.courses);
  assert.equal(courses.length, p.courses);
  assert.equal(Object.values(p.byCenter).reduce((a, b) => a + b, 0), p.courses);
});

test("센터별 최신 수강월보다 먼저 끝난 회차가 남아 있지 않다", () => {
  const { courses, months, pipeline } = load();
  const base = (c) => (pipeline.mode === "raw" ? pipeline.base[c.facility] : months[c.center]);
  for (const c of courses) if (c.periodEnd) assert.ok(c.periodEnd >= `${base(c)}-01`, `${c.id} ${c.periodEnd}`);
});

test("모든 강좌가 추천에 필요한 값을 갖고 있다", () => {
  const { courses } = load();
  const ids = new Set();
  for (const c of courses) {
    assert.ok(!ids.has(c.id), `중복 id ${c.id}`); ids.add(c.id);
    assert.ok(c.days.length > 0, c.id);
    assert.match(c.start, /^\d\d:\d\d$/);
    assert.ok(c.dur > 0 && c.price >= 0, c.id);
    assert.ok(c.minAge <= c.maxAge, c.id);
    assert.ok(c.raw && c.raw.강좌명 === c.name, c.id);
    assert.ok(c.ageBasis && c.levelBasis, c.id);
  }
});

test("'(토.자유수영)' 강좌는 그 요일을 강습 요일로 추천하지 않는다", () => {
  const { courses } = load();
  const free = courses.filter((c) => c.freeNote);
  assert.ok(free.length > 0);
  for (const c of free) {
    const fd = c.name.match(/\(([월화수목금토일·.]+?)\.?\s*자유수영\)/)[1];
    for (const d of c.days) assert.ok(!fd.includes(d), `${c.name} ${d}`);
  }
});

test("강좌명에 '연수'가 있으면 초급으로 분류하지 않는다", () => {
  const { courses } = load();
  for (const c of courses.filter((x) => /연수/.test(x.name) && !x.freeNote)) assert.ok(!c.levels.includes("초급"), c.name);
});

test("모든 추천 대상 강좌의 원본 행이 공개 파일에 있다", () => {
  const { courses } = load();
  const raw = JSON.parse(readFileSync("public/data/raw-rows.json", "utf8"));
  for (const c of courses) assert.ok(raw[c.rawKey], c.id);
  assert.equal(new Set(courses.map((c) => c.rawKey)).size, Object.keys(raw).length);
});

test("나이를 알 수 없어 '성인 간주'로 남은 강좌는 1% 미만이다", () => {
  const { courses, pipeline } = load();
  assert.equal(pipeline.ageUnknown, courses.filter((c) => !c.ageKnown).length);
  assert.ok(pipeline.ageUnknown < courses.length * 0.01, `${pipeline.ageUnknown}개`);
  for (const c of courses.filter((x) => x.facility === "올림픽공원스포츠센터" && /센터 강좌안내/.test(x.ageBasis))) assert.equal(c.minAge, 13, c.id);
});

test("레벨 없는 강좌는 '구분 없음'과 '미표기'로 나뉜다", () => {
  const { courses } = load();
  const labeled = new Set(courses.filter((c) => c.levels.length).map((c) => `${c.center}|${c.sport}`));
  for (const c of courses) {
    if (c.levels.length) assert.equal(c.levelKind, "labeled", c.id);
    else if (c.levelKind === "unknown") assert.ok(labeled.has(`${c.center}|${c.sport}`) && c.type !== "자유이용", c.id);
    else assert.equal(c.levelKind, "none", c.id);
  }
});
