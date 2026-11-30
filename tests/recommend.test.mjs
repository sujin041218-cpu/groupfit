// 추천 계산 확인: 가지치기 탐색 결과가 '모든 조합을 다 비교한 결과'와 같은지 대조합니다.
import test from "node:test";
import assert from "node:assert/strict";
import { COURSES } from "../src/data/courses.js";
import { recommend, suggest, units, windows, unitFit, timeFit, build, DAYS, num, levelOk } from "../src/lib/recommend.js";

let seq = 0;
const M = (o) => ({ id: ++seq, name: "", gender: "", age: "", sports: [], courses: [], level: "", priceMin: "", priceMax: "", type: "", bundle: "", ...o });
const S = (o) => ({ center: "ilsan", days: ["토"], slots: ["am"], custom: { start: "10:00", end: "12:00" }, mode: "each", align: "same", budgetMin: "", budgetMax: "", ...o });

function bruteForce(state) {
  const wins = windows(state), us = units(state), all = [];
  const lo = num(state.budgetMin), hi = num(state.budgetMax);
  for (const day of DAYS.filter((d) => state.days.includes(d))) {
    const cands = us.map((u) => COURSES.filter((c) => c.center === state.center && c.days.includes(day) && timeFit(c, wins) && c.cap >= u.length && unitFit(u, c)));
    if (cands.some((c) => !c.length)) continue;
    const go = (i, acc) => {
      if (i === cands.length) { const x = build(day, us, acc, cands, wins, state.align); if ((lo == null || x.total >= lo) && (hi == null || x.total <= hi)) all.push(x); return; }
      for (const c of cands[i]) go(i + 1, [...acc, c]);
    };
    go(0, []);
  }
  all.sort(state.sort === "price" ? (a, b) => a.total - b.total || a.score - b.score : (a, b) => a.score - b.score || a.total - b.total);
  return all;
}

const CASES = [
  ["가족 3명 일산 토 오전", S({ members: [M({ gender: "여", age: "40", sports: ["수영"] }), M({ gender: "남", age: "10", sports: ["수영"] }), M({ gender: "여", age: "68", sports: ["수영", "아쿠아로빅"] })] })],
  ["2명 분당 평일 오후·저녁, 이어서", S({ center: "bundang", days: ["월", "수"], slots: ["pm", "eve"], align: "chain", members: [M({ gender: "남", age: "9" }), M({ gender: "여", age: "38", sports: ["요가", "필라테스", "수영"] })] })],
  ["월 합계 낮은 순 정렬", S({ center: "olympic", days: ["화", "목"], slots: ["pm"], sort: "price", members: [M({ gender: "여", age: "40", sports: ["필라테스", "요가", "수영"] }), M({ gender: "남", age: "10" })] })],
  ["예산 제한", S({ center: "olympic", days: ["화"], slots: ["am"], budgetMax: "150000", members: [M({ gender: "여", age: "45" }), M({ gender: "남", age: "70" })] })],
];

for (const [name, st] of CASES) {
  test(`전수 비교와 같은 점수: ${name}`, () => {
    const r = recommend(st);
    const bf = bruteForce(st);
    assert.ok(r.exact);
    assert.equal(r.total, bf.length, "조합 총수");
    assert.equal(r.results.length, Math.min(5, bf.length));
    assert.deepEqual(r.results.map((x) => [x.score, x.total]), bf.slice(0, r.results.length).map((x) => [x.score, x.total]));
  });
}

test("결과가 없을 때 제안한 변경은 실제로 결과가 나온다", () => {
  const st = S({ center: "olympic", days: ["토"], slots: ["pm"], members: [M({ gender: "여", age: "40", sports: ["수영"] }), M({ gender: "남", age: "10", sports: ["수영", "농구"] })] });
  assert.equal(recommend(st).results.length, 0);
  const tips = suggest(st);
  assert.ok(tips.length > 0);
  for (const t of tips) assert.ok(recommend({ ...st, ...t.patch }).results.length > 0, t.text);
});

test("초급을 원하는 사람에게 연수·상급반을 추천하지 않는다", () => {
  const st = S({ days: ["화", "목"], slots: ["dawn", "am", "eve"], members: [M({ gender: "여", age: "40", sports: ["수영"], level: "초급" })] });
  for (const c of recommend(st).results.flatMap((x) => x.assign.map((a) => a.course))) assert.ok(!/연수|상급/.test(c.name), c.name);
});

test("제외 종목은 추천하지 않는다", () => {
  const st = S({ center: "olympic", days: ["화"], slots: ["pm"], members: [M({ gender: "여", age: "40", exclude: ["수영"] })] });
  const r = recommend(st);
  assert.ok(r.results.length > 0);
  for (const x of r.results) assert.notEqual(x.assign[0].course.sport, "수영");
});

test("예산 때문에 결과가 없으면 필요한 상한 금액을 제안하고, 그 금액으로 실제 결과가 나온다", () => {
  const st = S({ center: "olympic", days: ["화"], slots: ["pm"], budgetMax: "15000", members: [M({ gender: "여", age: "40" }), M({ gender: "남", age: "10" })] });
  assert.equal(recommend(st).results.length, 0);
  const t = suggest(st).find((x) => x.kind === "budget");
  assert.ok(t && /상한을/.test(t.text), "예산 제안 없음");
  assert.ok(recommend({ ...st, ...t.patch }).results.length > 0);
  assert.equal(recommend({ ...st, budgetMax: String(Number(t.patch.budgetMax) - 1) }).results.length, 0, "제안 금액이 최소가 아님");
});

test("레벨을 고르면 레벨 미표기 강좌는 '미표기 포함'을 켰을 때만 추천한다", () => {
  const unknown = COURSES.find((c) => c.levelKind === "unknown");
  const none = COURSES.find((c) => c.levelKind === "none");
  const m = M({ level: "초급" });
  assert.equal(levelOk(m, unknown), false);
  assert.equal(levelOk({ ...m, withUnlabeled: true }, unknown), true);
  assert.equal(levelOk(m, none), true, "레벨 구분이 없는 종목은 항상 통과");
  assert.equal(levelOk(M({}), unknown), true, "레벨을 고르지 않으면 통과");
  for (const c of COURSES.filter((x) => x.levels.length && !x.levels.includes("초급"))) assert.equal(levelOk({ ...m, withUnlabeled: true }, c), false);
});
