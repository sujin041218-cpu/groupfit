// 기관용 분석 — 강좌 데이터만으로 계산하는 '연령대별 공백'과 '가족 동시 수강 가능성'
import { COURSES } from "../data/courses.js";
import { DAYS, SLOTS, toMin } from "./recommend.js";

export const BANDS = [
  { id: "유아", min: 0, max: 6, rep: 5 },
  { id: "어린이", min: 7, max: 12, rep: 10 },
  { id: "청소년", min: 13, max: 18, rep: 15 },
  { id: "성인", min: 19, max: 54, rep: 40 },
  { id: "시니어", min: 55, max: 120, rep: 68 },
];
export const MAIN_SLOTS = SLOTS.filter((s) => s.id !== "custom");

export const PAIRS = [
  { id: "kid-parent", label: "어린이 + 부모", a: "어린이", b: "성인" },
  { id: "kid-grand", label: "어린이 + 조부모", a: "어린이", b: "시니어" },
  { id: "parent-grand", label: "부모 + 조부모", a: "성인", b: "시니어" },
  { id: "teen-parent", label: "청소년 + 부모", a: "청소년", b: "성인" },
];

const band = (id) => BANDS.find((b) => b.id === id);
// 나이 정보가 없는 강좌(대부분 성인반)는 성인에게만 열려 있다고 봅니다.
export const forBand = (c, b) => c.minAge <= b.max && c.maxAge >= b.min; // 나이 정보 없는 강좌는 19세 이상으로 변환돼 있음
const groupable = (c) => c.type !== "개인";

const slotOf = (c) => {
  const s = toMin(c.start);
  return MAIN_SLOTS.find((x) => s >= toMin(x.range[0]) && s < toMin(x.range[1]))?.id;
};
const inSlot = (c, sl) => {
  const [a, b] = [toMin(sl.range[0]), toMin(sl.range[1])];
  if (c.flexible) return toMin(c.start) < b && toMin(c.windowEnd || "21:50") > a;
  return slotOf(c) === sl.id;
};

/** 연령대 × 요일: 단체로 들을 수 있는 강좌 수 */
export function bandByDay(center) {
  const list = COURSES.filter((c) => c.center === center && groupable(c));
  return BANDS.map((b) => ({ band: b.id, cells: DAYS.map((d) => list.filter((c) => c.days.includes(d) && forBand(c, b)).length) }));
}

/** 요일 × 시간대: 두 연령대가 30분 안쪽 차이로 같이 시작할 수 있는 강좌 짝 수 */
export function pairGrid(center, pairId) {
  const p = PAIRS.find((x) => x.id === pairId);
  const A = band(p.a), B = band(p.b);
  const list = COURSES.filter((c) => c.center === center && groupable(c));
  return DAYS.map((d) => ({
    day: d,
    cells: MAIN_SLOTS.map((sl) => {
      const as = list.filter((c) => c.days.includes(d) && inSlot(c, sl) && forBand(c, A));
      const bs = list.filter((c) => c.days.includes(d) && inSlot(c, sl) && forBand(c, B));
      let pairs = 0;
      for (const x of as) for (const y of bs) {
        if (x.id === y.id) continue;
        if (x.flexible || y.flexible || Math.abs(toMin(x.start) - toMin(y.start)) <= 30) pairs++;
      }
      return { a: as.length, b: bs.length, pairs };
    }),
  }));
}

/** 공백 시간대: 한쪽 연령대는 강좌가 있는데 같이 시작할 짝이 없는 칸 */
export function gapRows(pairId, grid) {
  const p = PAIRS.find((x) => x.id === pairId);
  const out = [];
  grid.forEach((row) => row.cells.forEach((cell, i) => {
    if (cell.pairs > 0 || (cell.a === 0 && cell.b === 0)) return;
    out.push({ day: row.day, slot: MAIN_SLOTS[i], a: cell.a, b: cell.b, missing: cell.a === 0 ? p.a : cell.b === 0 ? p.b : null });
  }));
  // 주말 → 오후·저녁 → 강좌 수 많은 순 (가족이 움직이기 쉬운 때를 앞으로)
  const w = (r) => (/[토일]/.test(r.day) ? 100 : 0) + (/pm|eve/.test(r.slot.id) ? 10 : 0);
  return out.sort((x, y) => w(y) - w(x) || (y.a + y.b) - (x.a + x.b));
}

/** 시연용 개설 요청 — 실제 공백 칸에서 만들어 '데모'로 표시합니다. */
export function demoRequests() {
  const list = [];
  const SPORTS = { "어린이": ["수영", "농구", "트램폴린"], "성인": ["수영", "요가", "필라테스"], "시니어": ["아쿠아로빅", "수영"], "청소년": ["배드민턴", "탁구"] };
  let k = 0;
  for (const center of ["olympic", "ilsan", "bundang"]) {
    for (const pid of ["kid-parent", "kid-grand", "teen-parent"]) {
      const p = PAIRS.find((x) => x.id === pid);
      gapRows(pid, pairGrid(center, pid)).slice(0, 3).forEach((g, i) => {
        const times = 1 + ((k * 7 + i * 3) % 4);
        for (let t = 0; t < times; t++) {
          list.push({
            at: new Date(Date.UTC(2026, 10, 1 + ((k + t) % 20))).toISOString(), kind: t % 2 ? "zero" : "request", demo: true,
            center, days: [g.day], slots: [g.slot.id],
            members: [p.a, p.b].map((band) => ({ band, gender: "", sports: SPORTS[band] || [] })), note: "",
          });
        }
        k++;
      });
    }
  }
  return list;
}
