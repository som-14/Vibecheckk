// Plain-English description: Login page providing a clean authentication card with email and password fields.

import { useState } from "react";
import { useRouter } from "next/router";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("creator@vibecheck.test");
  const [password, setPassword] = useState("CreatorDevPassword123!");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error("We couldn't sign you in. Please check your email and password.");
      }

      if (typeof window !== "undefined") {
        sessionStorage.setItem("vibecheck_token", data.access_token);
        sessionStorage.setItem("vibecheck_email", email);
      }

      router.push("/");
    } catch (err) {
      setError(err.message || "We couldn't sign you in. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: "440px", width: "100%", textAlign: "center", background: "var(--bg-card)", border: "1px solid var(--border-card)", borderRadius: "var(--radius-xl)", padding: "40px 32px", boxShadow: "var(--shadow-card)" }}>
      <span className="brand-wordmark" style={{ fontSize: "30px", marginBottom: "8px", display: "inline-block" }}>
        VibeCheck
      </span>
      <p style={{ color: "var(--text-muted)", fontSize: "16px", marginBottom: "28px" }}>
        Check your video's vibe before you post
      </p>

      {error && (
        <div style={{ background: "#fef2f2", border: "1px solid #fecaca", color: "#991b1b", padding: "12px", borderRadius: "var(--radius-sm)", fontSize: "14px", marginBottom: "20px", textAlign: "left" }} role="alert">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
        <div style={{ textAlign: "left" }}>
          <label htmlFor="login-email" style={{ display: "block", fontSize: "13px", fontWeight: "600", color: "var(--text-muted)", marginBottom: "6px" }}>
            Email
          </label>
          <input
            id="login-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            style={{ width: "100%", padding: "12px 14px", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-sm)", fontSize: "15px", background: "var(--bg-input)", color: "var(--text-main)" }}
          />
        </div>

        <div style={{ textAlign: "left", marginBottom: "10px" }}>
          <label htmlFor="login-password" style={{ display: "block", fontSize: "13px", fontWeight: "600", color: "var(--text-muted)", marginBottom: "6px" }}>
            Password
          </label>
          <input
            id="login-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            style={{ width: "100%", padding: "12px 14px", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-sm)", fontSize: "15px", background: "var(--bg-input)", color: "var(--text-main)" }}
          />
        </div>

        <button
          type="submit"
          className="btn-primary"
          disabled={loading}
          style={{ width: "100%", justifyContent: "center", padding: "14px", fontSize: "16px" }}
        >
          {loading ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </div>
  );
}
