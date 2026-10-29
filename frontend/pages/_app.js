// Plain-English description: Root application component that loads the shared theme stylesheet and applies the top bar and footer layout shell to all pages except login.

import "../styles/theme.css";
import { useRouter } from "next/router";
import TopBar from "../components/TopBar";
import Footer from "../components/Footer";

export default function App({ Component, pageProps }) {
  const router = useRouter();
  const isLoginPage = router.pathname === "/login";

  if (isLoginPage) {
    return (
      <div className="app-shell" style={{ justifyContent: "center", alignItems: "center", padding: "20px" }}>
        <Component {...pageProps} />
      </div>
    );
  }

  return (
    <div className="app-shell">
      <TopBar />
      <main className="main-content">
        <Component {...pageProps} />
      </main>
      <Footer />
    </div>
  );
}
