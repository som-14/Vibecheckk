// Plain-English description: Root application component that loads the shared theme stylesheet, manages theme state, and applies the ambient background glow blobs and layout shell.

import "../styles/theme.css";
import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import TopBar from "../components/TopBar";
import Footer from "../components/Footer";

export default function App({ Component, pageProps }) {
  const router = useRouter();
  const isLoginPage = router.pathname === "/login";

  useEffect(() => {
    // Default to light theme on first visit or apply saved user preference
    if (typeof window !== "undefined") {
      const savedTheme = localStorage.getItem("vibecheck_theme") || "light";
      document.documentElement.setAttribute("data-theme", savedTheme);
    }
  }, []);

  return (
    <div className="app-shell">
      {/* Background ambient lighting blobs */}
      <div className="bg-blobs-layer" aria-hidden="true">
        <div className="ambient-glow glow-1 glow-animated" />
        <div className="ambient-glow glow-2" />
        <div className="ambient-glow glow-3" />
      </div>

      {!isLoginPage && <TopBar />}
      <main className={isLoginPage ? "main-content" : "main-content"} style={isLoginPage ? { justifyContent: "center", alignItems: "center" } : {}}>
        <Component {...pageProps} />
      </main>
      {!isLoginPage && <Footer />}
    </div>
  );
}
