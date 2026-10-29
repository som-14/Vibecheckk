// Plain-English description: Shared top navigation bar displaying the brand wordmark, page links, and an avatar dropdown with account email and sign out.

import { useState, useEffect, useRef } from "react";
import Link from "next/router";
import { useRouter } from "next/router";

export default function TopBar() {
  const router = useRouter();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [userEmail, setUserEmail] = useState("creator@vibecheck.test");
  const dropdownRef = useRef(null);

  useEffect(() => {
    // Read email or token info if available
    if (typeof window !== "undefined") {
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
          aria-label="User account menu"
        >
          {initial}
        </button>

        {dropdownOpen && (
          <div className="avatar-dropdown" role="menu">
            <div className="dropdown-email">{userEmail}</div>
            <div className="dropdown-role">Creator account</div>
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
