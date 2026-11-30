import { Link } from "react-router-dom";
import Logo from "./Logo.jsx";
import { MONTHS } from "../data/courses.js";

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap site-footer__inner">
        <div className="site-footer__brand">
          <Link to="/" className="brand" aria-label="그룹핏 홈"><Logo /></Link>
          <p>가족·단체 구성원마다 맞는 공공 체육시설 강좌를<br />같은 시간대로 묶어 추천합니다.</p>
        </div>
        <nav aria-label="바닥글 메뉴">
          <ul className="site-footer__links">
            <li><Link className="text-link" to="/service">강좌 추천</Link></li>
            <li><Link className="text-link" to="/about">소개</Link></li>
            <li><Link className="text-link" to="/contact">문의</Link></li>
            <li><Link className="text-link" to="/insights">센터 운영 분석</Link></li>
            <li><Link className="text-link" to="/data">데이터 출처</Link></li>
          </ul>
        </nav>
      </div>
      <div className="wrap site-footer__bottom">
        <p>강좌 정보 기준: 한국체육산업개발 강좌정보(공공데이터포털) · 최신 수강월 올림픽공원 {MONTHS.olympic} · 일산 {MONTHS.ilsan} · 분당 {MONTHS.bundang} · 정원은 잔여석이 아닙니다.</p>
        <p>© 2026 그룹핏 · 한국체육산업개발 공공데이터 활용 경진대회 출품작</p>
        <p>사진 <a className="text-link" href="https://www.pexels.com" target="_blank" rel="noopener noreferrer">Pexels</a> · 영상 <a className="text-link" href="https://mixkit.co" target="_blank" rel="noopener noreferrer">Mixkit</a> (무료 라이선스)</p>
      </div>
    </footer>
  );
}
