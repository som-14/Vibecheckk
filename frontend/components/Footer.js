// Plain-English description: Shared footer component displaying student project disclaimer and quick navigation links.

import { useRouter } from "next/router";

export default function Footer() {
  const router = useRouter();

  return (
    <footer className="app-footer">
      <span>VibeCheck &bull; student demo project. Analysis is simulated.</span>
      <div className="footer-links">
        <a
          href="/help"
          className="footer-link"
          onClick={(e) => {
            e.preventDefault();
            router.push("/help");
          }}
        >
          Help
        </a>
        <a
          href="/history"
          className="footer-link"
          onClick={(e) => {
            e.preventDefault();
            router.push("/history");
          }}
        >
          My checks
        </a>
      </div>
    </footer>
  );
}
