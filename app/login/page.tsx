"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

const TOKEN_KEY = "tvantage_api_token";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [autoLogging, setAutoLogging] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ── Auto-restore: silently re-authenticate if a stored token exists ───────
  // Uses a hard redirect through /api/auth/sso so the cookie is set
  // server-side before the middleware checks it (router.replace is not enough).
  useEffect(() => {
    // If SSO returned ?clear=1 the stored token is stale — remove it
    if (searchParams.get("clear") === "1") {
      localStorage.removeItem(TOKEN_KEY);
      setAutoLogging(false);
      return;
    }

    const stored = localStorage.getItem(TOKEN_KEY);
    if (!stored) { setAutoLogging(false); return; }
    window.location.href = `/api/auth/sso?token=${encodeURIComponent(stored)}&next=${encodeURIComponent(next)}`;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const year = useMemo(() => new Date().getFullYear(), []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.message || "Invalid credentials.");
        return;
      }

      if (data.token) localStorage.setItem(TOKEN_KEY, data.token);
      localStorage.setItem("tvantage_user", JSON.stringify(data.user));

      router.push(next);
      router.refresh();
    } catch {
      setError("Could not connect to server.");
    } finally {
      setLoading(false);
    }
  };

  if (autoLogging) {
    return (
      <div className="min-h-screen bg-[#07110c] flex items-center justify-center gap-3">
        <div className="w-7 h-7 rounded-full border-4 border-emerald-400 border-t-transparent animate-spin" />
        <p className="text-sm text-emerald-100/70 font-medium">Signing you in…</p>
      </div>
    );
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#07110c] text-slate-900">
      {/* Background */}
      <div className="absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.18),transparent_30%),radial-gradient(circle_at_bottom_right,rgba(0,112,74,0.22),transparent_28%),radial-gradient(circle_at_center,rgba(21,128,61,0.10),transparent_42%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(134,239,172,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(134,239,172,0.06)_1px,transparent_1px)] bg-[size:44px_44px] [mask-image:radial-gradient(circle_at_center,black,transparent_85%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.02),transparent_35%,rgba(0,0,0,0.12))]" />
      </div>

      <div className="pointer-events-none absolute left-[-120px] top-[-100px] h-[280px] w-[280px] rounded-full bg-emerald-400/12 blur-3xl" />
      <div className="pointer-events-none absolute bottom-[-120px] right-[-80px] h-[320px] w-[320px] rounded-full bg-green-700/18 blur-3xl" />

      <div className="relative mx-auto flex min-h-screen max-w-7xl items-center px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid w-full overflow-hidden rounded-[32px] border border-white/10 bg-white/80 shadow-[0_20px_80px_rgba(0,0,0,0.28)] backdrop-blur-xl lg:grid-cols-[1.15fr_0.85fr]">
          {/* Left panel */}
          <section className="relative hidden min-h-[720px] flex-col justify-between overflow-hidden bg-[#08130e] p-10 text-white lg:flex">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(16,185,129,0.28),transparent_35%),radial-gradient(circle_at_80%_30%,rgba(0,112,74,0.24),transparent_30%),radial-gradient(circle_at_70%_80%,rgba(255,255,255,0.08),transparent_25%)]" />
            <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.02),transparent_40%,rgba(255,255,255,0.03))]" />

            <div className="relative z-10">
              <div className="inline-flex items-center gap-3 rounded-full border border-white/15 bg-white/10 px-4 py-2 backdrop-blur-md">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-slate-900 shadow-lg">
                  <svg
                    className="h-5 w-5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                    <polyline points="9 22 9 12 15 12 15 22" />
                  </svg>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.24em] text-white/60">
                    Telcovantage
                  </p>
                  <p className="text-sm font-medium text-white/90">
                    Site Map Reader
                  </p>
                </div>
              </div>
            </div>

            <div className="relative z-10 max-w-xl">
              <div className="mb-6 inline-flex rounded-full border border-emerald-300/20 bg-emerald-400/10 px-3 py-1 text-xs tracking-[0.18em] text-emerald-100/80 backdrop-blur-md">
                Welcome To Telcovantage Sitemap Reader
              </div>

              <h1 className="text-5xl font-semibold leading-[1.02] tracking-[-0.04em]">
                Review, navigate, and manage your site map workspace with clarity.
              </h1>

              <p className="mt-6 max-w-lg text-base leading-7 text-slate-300">
                A refined internal experience for teams working across structured
                site data, audits, and navigation workflows.
              </p>

              <div className="mt-10 grid grid-cols-3 gap-4">
                {[
                  { label: "Uptime", value: "99.9%" },
                  { label: "Protected", value: "SSO Ready" },
                  { label: "Teams", value: "Internal Use" },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-2xl border border-white/10 bg-white/10 p-4 backdrop-blur-md"
                  >
                    <p className="text-xs uppercase tracking-[0.18em] text-white/50">
                      {item.label}
                    </p>
                    <p className="mt-2 text-lg font-semibold text-white">
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative z-10 flex items-center justify-between text-sm text-white/50">
              <p>Powered By Telcovantage AI Developers</p>
              <p>© {year}</p>
            </div>
          </section>

          {/* Right panel */}
          <section className="flex min-h-[720px] items-center justify-center p-6 sm:p-10 lg:p-12">
            <div className="w-full max-w-md">
              <div className="mb-8 lg:hidden">
                <div className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#08130e] text-white shadow-lg">
                  <svg
                    className="h-6 w-6"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                    <polyline points="9 22 9 12 15 12 15 22" />
                  </svg>
                </div>
                <p className="text-sm font-medium text-slate-500">Telcovantage</p>
                <h1 className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-slate-900">
                  Sign in to Site Map Reader
                </h1>
                <p className="mt-3 text-sm leading-6 text-slate-500">
                  Access your workspace securely and continue where you left off.
                </p>
              </div>

              <div className="hidden lg:block">
                <p className="text-sm font-medium text-slate-500">Welcome back</p>
                <h2 className="mt-2 text-4xl font-semibold tracking-[-0.04em] text-slate-950">
                  Sign in
                </h2>
                <p className="mt-3 text-sm leading-6 text-slate-500">
                  Enter your credentials to continue to your dashboard.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="mt-8 space-y-5">
                {error && (
                  <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    <svg
                      className="mt-0.5 h-4 w-4 shrink-0"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <circle cx="12" cy="12" r="10" />
                      <line x1="12" y1="8" x2="12" y2="12" />
                      <line x1="12" y1="16" x2="12.01" y2="16" />
                    </svg>
                    <span>{error}</span>
                  </div>
                )}

                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">
                    Email address
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      required
                      autoFocus
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@telcovantage.com"
                      className="h-13 w-full rounded-2xl border border-slate-200 bg-white px-4 pr-12 text-[15px] text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
                    />
                    <div className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-slate-400">
                      <svg
                        className="h-5 w-5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M4 4h16v16H4z" opacity="0" />
                        <path d="M4 8l8 5 8-5" />
                        <rect x="3" y="5" width="18" height="14" rx="2" />
                      </svg>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium text-slate-700">
                      Password
                    </label>
                    <button
                      type="button"
                      className="text-sm font-medium text-slate-500 transition hover:text-emerald-700"
                    >
                      Forgot password?
                    </button>
                  </div>

                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="h-13 w-full rounded-2xl border border-slate-200 bg-white px-4 pr-12 text-[15px] text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute inset-y-0 right-3 flex items-center rounded-xl px-2 text-slate-400 transition hover:text-slate-700"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? (
                        <svg
                          className="h-5 w-5"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20C7 20 2.73 16.89 1 12c.92-2.6 2.68-4.78 4.94-6.22" />
                          <path d="M10.58 10.58A2 2 0 0 0 12 14a2 2 0 0 0 1.42-.58" />
                          <path d="M9.88 5.09A10.94 10.94 0 0 1 12 4c5 0 9.27 3.11 11 8a11.05 11.05 0 0 1-3.09 4.56" />
                          <path d="M1 1l22 22" />
                        </svg>
                      ) : (
                        <svg
                          className="h-5 w-5"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="group inline-flex h-13 w-full items-center justify-center gap-3 rounded-2xl bg-[#08130e] px-5 text-sm font-semibold text-white transition-all hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {loading ? (
                    <>
                      <span className="h-4 w-4 rounded-full border-2 border-white/80 border-t-transparent animate-spin" />
                      Signing in...
                    </>
                  ) : (
                    <>
                      Continue to dashboard
                      <svg
                        className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M5 12h14" />
                        <path d="m12 5 7 7-7 7" />
                      </svg>
                    </>
                  )}
                </button>

                <div className="relative py-2">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-200" />
                  </div>
                  <div className="relative flex justify-center">
                    <span className="bg-white px-3 text-xs uppercase tracking-[0.16em] text-slate-400">
                      Secure internal access
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 px-4 py-4">
                  <p className="text-sm font-medium text-slate-700">
                    Protected workspace
                  </p>
                  <p className="mt-1 text-sm leading-6 text-slate-500">
                    Your session is securely authenticated before access is granted.
                  </p>
                </div>
              </form>

              <p className="mt-8 text-center text-xs text-slate-400">
                Telcovantage © {year}
              </p>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}