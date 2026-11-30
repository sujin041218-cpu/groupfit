// 검색 조건을 주소(URL)에 담아 공유 — 서버 없이 같은 조건·같은 결과를 다시 엽니다.
const b64 = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s) => decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/"))));

export function encodeState(st) {
  const slim = {
    c: st.center, d: st.days, s: st.slots, cu: st.custom, g: st.groupType, mo: st.mode, al: st.align, so: st.sort,
    b: [st.budgetMin, st.budgetMax],
    m: st.members.map((m) => [m.name, m.gender, m.age, m.sports, m.courses, m.level, m.priceMin, m.priceMax, m.type, m.bundle, m.exclude, m.withUnlabeled ? 1 : 0]),
  };
  return b64(JSON.stringify(slim));
}

export function decodeState(q) {
  try {
    const x = JSON.parse(unb64(q));
    return {
      center: x.c, days: x.d, slots: x.s, custom: x.cu, groupType: x.g, mode: x.mo, align: x.al || "same", sort: x.so || "time",
      budget: { min: x.b?.[0] || "", max: x.b?.[1] || "" },
      members: x.m.map(([name, gender, age, sports, courses, level, priceMin, priceMax, type, bundle, exclude, wu]) =>
        ({ name, gender, age, sports: sports || [], courses: courses || [], level: level || "", priceMin: priceMin || "", priceMax: priceMax || "", type: type || "", bundle: bundle || "", exclude: exclude || [], withUnlabeled: !!wu })),
    };
  } catch { return null; }
}

export function shareUrl(st) {
  const { origin, pathname } = window.location;
  return `${origin}${pathname}#/service?q=${encodeState(st)}`;
}
