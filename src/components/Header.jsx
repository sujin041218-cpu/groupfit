import { useEffect, useState } from "react";
import { NavLink, Link, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import Logo from "./Logo.jsx";

const NAV = [
  { to: "/", label: "홈", end: true },
  { to: "/service", label: "서비스" },
  { to: "/insights", label: "운영 분석" },
  { to: "/about", label: "소개" },
  { to: "/contact", label: "문의" },
];

export default function Header() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);

  return (
    <header className="site-header">
      <div className="wrap site-header__inner">
        <Link to="/" className="brand" aria-label="그룹핏 홈">
          <Logo />
        </Link>
        <button
          type="button"
          className="menu-btn"
          aria-expanded={open}
          aria-controls="site-nav"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
          <span className="sr-only">{open ? "메뉴 닫기" : "메뉴 열기"}</span>
        </button>
        <nav id="site-nav" className={`site-nav${open ? " is-open" : ""}`} aria-label="주 메뉴">
          <ul>
            {NAV.map((n) => (
              <li key={n.to}>
                <NavLink to={n.to} end={n.end} className="nav-link">{n.label}</NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <Link to="/service" className="text-link site-header__cta">강좌 추천 받기</Link>
      </div>
    </header>
  );
}
