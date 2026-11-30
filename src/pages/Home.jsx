import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronDown } from "lucide-react";
import { useEffect } from "react";
import Photo, { preloadSportPhotos } from "../components/Photo.jsx";
import BgVideo from "../components/BgVideo.jsx";
import { VIDEOS, INTRO_PHOTO } from "../data/media.js";
import { COURSES, CENTERS } from "../data/courses.js";
import { toMin, toTime } from "../lib/recommend.js";
import "../styles/home.css";

const BENEFITS = [
  ["모두가 같은 시각에 시작", "구성원별 강좌를 시작 시간 차이가 가장 작은 조합부터 보여 드려요."],
  ["한 사람씩 따로 맞춤", "나이·성별·레벨·수강료·강습유형을 구성원마다 따로 적용해요."],
  ["시설 사이 이동까지 계산", "같은 시설을 우선하고, 다르면 걸어서 몇 분인지 알려 드려요."],
  ["단체 수강도 한 번에", "학교·동호회·복지관은 정원이 넉넉한 강좌로 함께 듣는 조합을 찾아요."],
  ["가입 없이, 비용 없이", "회원가입도 결제도 없이 바로 써요. 입력한 내용은 저장하지 않아요."],
];

const SPORTS = ["수영", "요가", "필라테스", "라인댄스", "아쿠아로빅", "농구", "배드민턴", "골프"];

const CENTER_STATS = CENTERS.map((ct) => {
  const list = COURSES.filter((c) => c.center === ct.id);
  const count = {};
  list.forEach((c) => { count[c.sport] = (count[c.sport] || 0) + 1; });
  const top = Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([s]) => s);
  return { ...ct, total: list.length, sports: Object.keys(count).length, top };
});


const SOURCES = ["한국체육산업개발 공공데이터", "올림픽공원", "일산스포츠센터", "분당스포츠센터"];

const FAQ = [
  { q: "여기서 수강 신청까지 할 수 있나요?", a: "지금은 강좌 조합 추천까지 제공해요. 추천된 강좌의 세부내용에서 '강좌 페이지로 이동'을 누르면 해당 센터의 신청 화면으로 갈 수 있어요. 여러 명을 한 번에 신청하는 단체 신청 기능은 준비 중이에요." },
  { q: "어느 센터의 강좌를 볼 수 있나요?", a: "올림픽공원(수영장·스포츠센터 통합), 일산스포츠센터, 분당스포츠센터 세 곳이에요. 강좌 정보는 공공데이터를 전처리해 그대로 씁니다." },
  { q: "몇 명까지 함께 찾을 수 있나요?", a: "인원 제한은 없어요. 다만 구성원이 많을수록 모두가 같은 시간에 시작하는 조합이 줄어들 수 있어서, 요일이나 시간대를 넓혀 보시길 권해요." },
  { q: "학교나 복지관처럼 큰 단체도 쓸 수 있나요?", a: "네. 단체 유형에서 학교·동호회·복지관을 고르면, 한 강좌를 함께 듣는 '전원 단체 수강'이나 연령대별 '일부 묶기'로 정원이 넉넉한 강좌만 추천해요." },
  { q: "입력한 나이나 성별이 저장되나요?", a: "저장하지 않아요. 입력한 내용은 지금 보고 있는 브라우저 안에서만 계산에 쓰이고, 페이지를 닫으면 사라집니다." },
  { q: "조건에 맞는 강좌가 하나도 없으면요?", a: "요일이나 시간대를 하나 더 고르거나, 희망 종목을 비워 두면 후보가 늘어나요. 그래도 원하는 강좌가 없다면 문의 페이지에서 강좌 개설을 요청해 주세요." },
];

function SportShowcase() {
  const [sport, setSport] = useState(SPORTS[0]);
  const course = useMemo(() => {
    const list = COURSES.filter((c) => c.center === "olympic" && c.sport === sport && !c.flexible);
    return list.find((c) => c.days.includes("토")) || list[0] || COURSES.find((c) => c.sport === sport);
  }, [sport]);
  const center = CENTERS.find((x) => x.id === course.center)?.name;
  const time = course.flexible ? `${course.start}~${course.windowEnd} 자유 이용` : `${course.start}~${toTime(toMin(course.start) + course.dur)}`;
  return (
    <>
      <div className="pills" role="tablist" aria-label="종목">
        {SPORTS.map((s) => (
          <button key={s} type="button" role="tab" aria-selected={s === sport} className={`pill${s === sport ? " is-on" : ""}`} onClick={() => setSport(s)}>{s}</button>
        ))}
      </div>
      <div className="showcase" role="tabpanel" aria-label={`${sport} 강좌`}>
        <div className="showcase__media" key={sport}>
          <Photo sport={sport} />
        </div>
        <div className="showcase__info">
          <h3>{course.name}</h3>
          <p>{center} · {course.facility}</p>
          <p>{course.level} · {!course.ageKnown ? "나이 제한 정보 없음" : course.maxAge >= 99 ? `${course.minAge}세 이상` : `${course.minAge}~${course.maxAge}세`} · {course.days.join("·")} {time}</p>
          <p>월 {course.price.toLocaleString("ko-KR")}원</p>
          <span className="pill pill--tag">{course.type}</span>
        </div>
      </div>
    </>
  );
}


export default function Home() {
  useEffect(() => { preloadSportPhotos(); }, []);
  return (
    <div className="home">
      <section className="hero" aria-labelledby="hero-title">
        <BgVideo className="hero__bg" src={VIDEOS.hero.src} poster={VIDEOS.hero.poster} />
        <div className="wrap hero__grid">
          <div className="hero__copy" data-enter>
            <h1 id="hero-title">아이가 수영하는 동안,<br />엄마도 운동합니다.</h1>
            <p>같은 날 같은 시간, 가족이 각자 들을 강좌를 한 번에 찾아 드려요.</p>
            <div className="hero__actions">
              <Link to="/service" className="btn btn--light">강좌 찾기</Link>
              <span className="hero__fine">올림픽공원 · 일산 · 분당</span>
            </div>
          </div>
        </div>
      </section>

      <section className="intro" aria-labelledby="intro-title">
        <div className="wrap">
          <div className="center-head">
            <h2 id="intro-title">따로 찾던 운동, 한 번에</h2>
            <p>구성원 나이와 원하는 종목만 적으면, 같은 시각에 시작하는 강좌 조합을 골라 드려요.</p>
          </div>
          <div className="intro__split">
            <figure className="intro__photo">
              <img src={INTRO_PHOTO.src} alt={INTRO_PHOTO.alt} loading="lazy" />
            </figure>
            <div className="benefits">
                            <ul>
                {BENEFITS.map(([t, d]) => (
                  <li key={t}>
                    <Check size={18} aria-hidden="true" />
                    <div><strong>{t}</strong><span>{d}</span></div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="sports" aria-labelledby="sports-title">
        <div className="wrap">
          <div className="center-head">
            <h2 id="sports-title">종목도, 강좌도 다양하게</h2>
            <p>수영과 필라테스부터 실버 라인댄스, 어린이 농구까지. 세 센터의 강좌 가운데 구성원마다 맞는 강좌를 골라 드려요.</p>
          </div>
          <SportShowcase />
        </div>
      </section>

      <section className="experts" aria-labelledby="experts-title">
        <div className="wrap">
          <div className="center-head">
            <h2 id="experts-title">세 센터, {COURSES.length.toLocaleString("ko-KR")}개 강좌</h2>
            <p>공공데이터 강좌 중 지금 운영 중인 것만 골라 추천해요.</p>
          </div>
          <ul className="centers">
            {CENTER_STATS.map((c) => (
              <li key={c.id} className="centers__item">
                <strong className="centers__num">{c.total.toLocaleString("ko-KR")}</strong>
                <span className="centers__name">{c.name}</span>
                <span className="centers__meta">{c.sports}개 종목 · {c.top.join("·")} 순으로 많아요</span>
              </li>
            ))}
          </ul>
          <div className="center-action"><Link to="/service" className="btn">강좌 둘러보기</Link></div>
        </div>
      </section>


      <section className="sources" aria-labelledby="sources-title">
        <div className="wrap">
          <h2 id="sources-title">공공데이터로 만듭니다</h2>
          <ul className="sources__row">{SOURCES.map((s) => <li key={s}>{s}</li>)}</ul>
        </div>
      </section>

      <section className="journey" aria-labelledby="journey-title">
        <BgVideo className="journey__bg" src={VIDEOS.water.src} poster={VIDEOS.water.poster} />
        <div className="wrap journey__wrap">
          <div className="journey__box">
            <h2 id="journey-title">이번 주말,<br />함께 운동을<br />시작해 보세요</h2>
            <p>센터와 요일을 고르고 구성원을 적으면 끝이에요.</p>
            <Link to="/service" className="btn">강좌 추천 시작하기</Link>
            <p className="journey__fine">학교·복지관 단체 상담은 <Link className="text-link" to="/contact">문의하기</Link></p>
          </div>
        </div>
      </section>

      <section className="faq" aria-labelledby="faq-title">
        <div className="wrap faq__wrap">
          <h2 id="faq-title">자주 묻는 질문</h2>
          <div className="faq__list">
            {FAQ.map((f) => (
              <details key={f.q}>
                <summary>{f.q}<ChevronDown size={18} className="faq__chev" aria-hidden="true" /></summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
