// Plain-English description: Root application component that loads the shared theme stylesheet and provides the ambient 3D layout canvas for all screens.

import "../styles/theme.css";

export default function App({ Component, pageProps }) {
  return (
    <div className="ambient-canvas">
      <div className="ambient-blob" aria-hidden="true" />
      <main className="content-wrapper">
        <Component {...pageProps} />
      </main>
    </div>
  );
}
