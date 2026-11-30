import { useEffect } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import Header from "./components/Header.jsx";
import Footer from "./components/Footer.jsx";
import ChatBot from "./components/ChatBot.jsx";
import Home from "./pages/Home.jsx";
import Service from "./pages/Service.jsx";
import About from "./pages/About.jsx";
import Contact from "./pages/Contact.jsx";
import Insights from "./pages/Insights.jsx";
import DataSource from "./pages/DataSource.jsx";

const TITLES = { "/": "", "/service": "강좌 추천", "/about": "소개", "/contact": "문의", "/insights": "센터 운영 분석", "/data": "데이터 출처" };

export default function App() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
    const t = TITLES[pathname];
    document.title = t ? `${t} · 그룹핏` : "그룹핏 · 가족·단체 동시 수강 추천";
  }, [pathname]);

  return (
    <>
      <a className="skip" href="#main">본문으로 바로가기</a>
      <Header />
      <main id="main" tabIndex={-1}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/service" element={<Service />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/insights" element={<Insights />} />
          <Route path="/data" element={<DataSource />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
      <Footer />
      <ChatBot />
    </>
  );
}
