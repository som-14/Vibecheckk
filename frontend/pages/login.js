// Plain-English description: Login page providing a clean, friendly authentication card with email and password fields.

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
      }

      router.push("/upload");
    } catch (err) {
      setError(err.message || "We ran into an issue connecting. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card-3d" style={{ textAlign: "center" }}>
      <span className="brand-mark">VibeCheck</span>
      <p className="brand-subtitle">Check your video's vibe before you post</p>

      {error && (
        <div className="alert-polite" role="alert">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column" }}>
        <div className="input-group">
          <label htmlFor="login-email" className="input-label">
            Email
          </label>
          <input
            id="login-email"
            type="email"
            className="input-field"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
        </div>

        <div className="input-group" style={{ marginBottom: "28px" }}>
          <label htmlFor="login-password" className="input-label">
            Password
          </label>
          <input
            id="login-password"
            type="password"
            className="input-field"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
          />
        </div>

        <button type="submit" className="btn-primary-3d" disabled={loading}>
          {loading ? "Signing in..." : "Check in"}
        </button>
      </form>
    </div>
  );
}
