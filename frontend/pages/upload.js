// Plain-English description: Redirects legacy upload route to the main Google-style search engine home page.

import { useEffect } from "react";
import { useRouter } from "next/router";

export default function UploadRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/");
  }, [router]);

  return (
    <div style={{ textAlign: "center", padding: "40px" }}>
      <p style={{ color: "var(--text-muted)" }}>Opening VibeCheck...</p>
    </div>
  );
}
