// Plain-English description: Shared top navigation bar displaying the brand wordmark, page links, and an avatar dropdown with account email, theme toggle, and sign out.

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/router";

export default function TopBar() {
  const router = useRouter();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [userEmail, setUserEmail] = useState("creator@vibecheck.test");
  const [currentTheme, setCurrentTheme] = useState("light");
  const dropdownRef = useRef(null);

  useEffect(() => {
    // Read saved theme and email
    if (typeof window !== "undefined") {
      const savedTheme = localStorage.getItem("vibecheck_theme") || "light";
      setCurrentTheme(savedTheme);

      const storedEmail = sessionStorage.getItem("vibecheck_email");
      if (storedEmail) setUserEmail(storedEmail);
    }

    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handleToggleTheme = () => {
    const nextTheme = currentTheme === "dark" ? "light" : "dark";
    setCurrentTheme(nextTheme);
    if (typeof window !== "undefined") {
      localStorage.setItem("vibecheck_theme", nextTheme);
      document.documentElement.setAttribute("data-theme", nextTheme);
    }
  };

  const handleSignOut = () => {
    if (typeof window !== "undefined") {
      sessionStorage.removeItem("vibecheck_token");
      sessionStorage.removeItem("vibecheck_email");
    }
    router.push("/login");
  };

  const initial = userEmail ? userEmail.charAt(0).toUpperCase() : "C";

  return (
    <header className="top-bar">
      <div className="top-bar-left">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            router.push("/");
          }}
          className="brand-wordmark"
        >
          VibeCheck
        </a>

        <nav className="top-nav" aria-label="Main Navigation">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              router.push("/");
            }}
            className={`top-nav-link ${router.pathname === "/" ? "active" : ""}`}
          >
            Home
          </a>
          <a
            href="/history"
            onClick={(e) => {
              e.preventDefault();
              router.push("/history");
            }}
            className={`top-nav-link ${router.pathname === "/history" ? "active" : ""}`}
          >
            My checks
          </a>
          <a
            href="/help"
            onClick={(e) => {
              e.preventDefault();
              router.push("/help");
            }}
            className={`top-nav-link ${router.pathname === "/help" ? "active" : ""}`}
          >
            Help
          </a>
        </nav>
      </div>

      <div style={{ position: "relative" }} ref={dropdownRef}>
        <button
          type="button"
          className="user-avatar-btn"
          onClick={() => setDropdownOpen(!dropdownOpen)}
          aria-expanded={dropdownOpen}
          aria-label="User account and settings menu"
        >
          {initial}
        </button>

        {dropdownOpen && (
          <div className="avatar-dropdown" role="menu">
            <div className="dropdown-email">{userEmail}</div>
            <div className="dropdown-role">Creator account</div>

            <div className="dropdown-divider" />

            <button
              type="button"
              className="dropdown-theme-toggle"
              onClick={handleToggleTheme}
              role="menuitem"
            >
              <span>Theme</span>
              <span>{currentTheme === "dark" ? "🌙 Dark" : "☀️ Light"}</span>
            </button>

            <div className="dropdown-divider" />

            <button
              type="button"
              className="dropdown-signout"
              onClick={handleSignOut}
              role="menuitem"
            >
              Sign out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
