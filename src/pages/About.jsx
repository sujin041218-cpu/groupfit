import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import "../styles/pages.css";
import RAW from "../data/courses.json";

const PIPE = RAW.pipeline;
const fmt = (n) => n.toLocaleString("ko-KR");

const HOW = [
  { t: "조건에 맞는 강좌만 남깁니다", d: "고른 센터·요일·시간대에 열리는 강좌 가운데, 구성원마다 나이·성별·레벨·수강료·강습유형이 맞는 강좌만 후보로 남겨요." },
  { t: "함께 들을 사람을 묶습니다", d: "'일부 묶기'나 '전원 단체 수강'을 고르면 묶인 사람 모두에게 맞고, 정원이 인원보다 넉넉한 강좌만 남겨요." },
  { t: "가능한 조합을 빠짐없이 비교합니다", d: "같은 요일 안에서 구성원별 후보를 하나씩 골라 만들 수 있는 조합을 모두 세고, 그중 상위 5개를 찾아요. 더 나은 조합이 나올 수 없는 경우만 계산을 건너뛰기 때문에, 모든 조합을 하나하나 비교한 결과와 같습니다(자동 테스트로 확인)." },
  { t: "시간이 잘 맞는 순서로 5개를 보여 줍니다", d: "'같은 시각에'는 시작 시각 차이(분), '앞뒤로 이어서'는 기다리는 시간과 겹치는 시간(분)을 점수로 쓰고, 시설을 옮겨야 하면 15점을 더해요. 점수가 같으면 월 수강료 합계가 낮은 조합이 앞에 와요." },
];

const FIELDS = [
  ["센터·시설", "올림픽공원(수영장·스포츠센터), 일산, 분당"],
  ["원본 강좌명·수강대상", "추천 결과 '상세 정보'의 원본 데이터, 나이·레벨 추정 근거"],
  ["요일·시작 시각·수업 시간", "동시간대 조합과 타임테이블"],
  ["대상 연령·성별", "구성원별 필수 조건"],
  ["종목·강습명·레벨", "희망 종목, 희망 강습 검색"],
  ["강습유형·정원", "단체·소수정예·자유이용, 단체 수강 가능 여부"],
  ["수강월·종료일", "최근 12개월 안에 운영 중인 강좌만 사용"],
  ["강좌설명(15147992)", "종목 안내 문구와 안내 페이지 링크"],
  ["월 수강료", "구성원별 범위, 조합 합계 범위"],
];

const NEXT = [
  ["바꿀 조건 제안", "추천이 없을 때 요일·시간대·종목 중 무엇을 바꾸면 조합이 나오는지 실제 강좌로 제안", true],
  ["센터 운영 분석", "공공데이터 시간표로 센터별 공백 시간대·가족 동시 수강 가능 시간을 계산하고, 고객의 소리와 이용자 개설 요청을 함께 정리", true],
  ["신청 명단·공유", "추천 조합을 엑셀 명단으로 받거나 인쇄하고, 같은 조건을 링크로 공유", true],
  ["앞뒤로 이어 듣기", "아이 수업이 끝나면 부모 수업이 이어지는 조합", true],
  ["수강신청 화면 연결", "추천 강좌마다 [신청]으로 한국체육산업개발 온라인 수강신청 화면 열기, 명단에 예비 강좌 저장", true],
  ["잔여석 연동", "공사가 잔여석 정보를 공개하면 추천 단계에서 자리 있는 강좌를 먼저 보여 주기", false],
  ["강좌별 신청 바로가기", "강좌별 신청 주소가 공개되면 [신청]이 그 강좌 화면으로 바로 열리게 하기", false],
  ["서버 집계", "개설 요청을 서버에 모아 센터 담당자가 함께 보기", false],
];


export default function About() {

  return (
    <div className="page">
      <div className="page-head">
        <div className="wrap">
          <nav className="crumb" aria-label="현재 위치"><Link to="/">홈</Link><span aria-hidden="true">›</span><span>소개</span></nav>
          <h1>가족·단체가 함께 운동할 수 있게 만들었어요</h1>
          <p>공공 체육시설 강좌는 한 사람 기준으로 찾게 되어 있어요. 그룹핏은 가족과 단체가 한 번에, 같은 시간으로 찾을 수 있게 강좌 정보를 다시 엮었습니다.</p>
        </div>
      </div>

      <div className="wrap prose-grid">
        <section aria-labelledby="why">
          <h2 id="why">왜 만들었나요</h2>
          <div className="prose">
            <p>아이가 수영을 배우는 동안 부모도 운동을 하고 싶고, 할머니도 같은 날 함께 센터에 가고 싶을 때가 있어요. 그런데 강좌 안내는 종목별·대상별로 나뉘어 있어서, 세 사람의 시간을 맞추려면 표를 여러 개 열어 비교해야 했어요.</p>
            <p>학교·동호회·복지관처럼 여러 명이 함께 수강할 때도 마찬가지예요. 정원이 남아 있는지, 모두의 나이에 맞는지까지 하나씩 확인해야 하죠. 그룹핏은 이 확인을 한 화면에서 끝내는 것을 목표로 합니다.</p>
          </div>
        </section>

        <section aria-labelledby="how">
          <h2 id="how">추천은 이렇게 정해요</h2>
          <ol className="how">
            {HOW.map((h, i) => (
              <li key={h.t}>
                <span className="how__n" aria-hidden="true">{i + 1}</span>
                <div><h3>{h.t}</h3><p>{h.d}</p></div>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="data">
          <h2 id="data">쓰는 데이터</h2>
          <div className="prose"><p>한국체육산업개발이 공개한 체육시설 강좌 데이터를 씁니다. 올림픽공원(수영장·스포츠센터)·일산·분당 센터의 강좌정보를 전처리해, 최근 12개월 안에 운영 중인 강좌만 남겼어요. 이미 끝난 회차와 폐강 표시가 있는 강좌는 뺐고, 나이는 강좌명(출생연도·학년)과 수강대상에서 뽑았어요. 강좌설명 데이터(15147992)를 이어 붙여 종목 안내도 함께 보여 드립니다.</p></div>
          <table className="table">
            <caption className="sr-only">추천에 쓰는 데이터 항목</caption>
            <thead><tr><th scope="col">데이터 항목</th><th scope="col">어디에 쓰나요</th></tr></thead>
            <tbody>{FIELDS.map(([a, b]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td></tr>)}</tbody>
          </table>
        </section>

        <section aria-labelledby="pipe">
          <h2 id="pipe">데이터 처리 과정</h2>
          <div className="prose"><p>원본 {fmt(Object.values(PIPE.rawRows).reduce((x, y) => x + y, 0))}행에서 운영 중인 강좌 {fmt(PIPE.courses)}개를 골라 추천에 씁니다. 단계별 행 수, 전처리 규칙, 파일 지문(SHA-256), 강좌별 원본 행은 <Link to="/data">데이터 출처</Link> 페이지에서 확인할 수 있습니다.</p></div>
        </section>

        <section aria-labelledby="next">
          <h2 id="next">추가한 기능과 다음 단계</h2>
          <ul className="next">
            {NEXT.map(([a, b, done]) => (
              <li key={a}><span className={`tag ${done ? "tag--done" : "tag--soft"}`}>{done ? "적용" : "준비 중"}</span><strong>{a}</strong><span>{b}</span></li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="who" className="who">
          <h2 id="who">만든 사람들</h2>
          <div className="prose"><p>2026 한국체육산업개발 공공데이터 활용 경진대회에 출품한 팀이 만들었어요. 제안이나 오류는 언제든 알려 주세요.</p></div>
          <Link className="text-link who__link" to="/contact">문의하기 <ArrowRight size={18} aria-hidden="true" /></Link>
        </section>
      </div>
    </div>
  );
}
