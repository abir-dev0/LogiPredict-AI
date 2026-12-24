import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, Lock, Mail, User } from "lucide-react";
import { ApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";

export function AuthPage({ initialMode = "login" }: { initialMode?: "login" | "register" }) {
  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { login, register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await register(email, fullName, password);
      }
      navigate("/");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#060B18] px-4 py-10 text-slate-100">
      {/* Animated Motion Backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="animate-orb-a absolute -left-24 -top-24 h-[460px] w-[460px] rounded-full opacity-40 blur-3xl"
          style={{ background: "radial-gradient(circle, #2563EB 0%, transparent 70%)" }}
        />
        <div
          className="animate-orb-b absolute -bottom-32 -right-24 h-[520px] w-[520px] rounded-full opacity-35 blur-3xl"
          style={{ background: "radial-gradient(circle, #0EA5E9 0%, transparent 70%)" }}
        />
        <div
          className="animate-orb-c absolute left-1/2 top-1/3 h-[380px] w-[380px] -translate-x-1/2 rounded-full opacity-25 blur-3xl"
          style={{ background: "radial-gradient(circle, #3B82F6 0%, transparent 70%)" }}
        />

        {/* Subtle Dot Grid */}
        <div
          className="absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage: "radial-gradient(rgba(148, 163, 184, 0.7) 1px, transparent 1px)",
            backgroundSize: "32px 32px",
          }}
        />

        {/* Animated Global Logistics Route Arcs */}
        <svg
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full opacity-55"
        >
          <path
            d="M -60 660 Q 360 320 740 480 T 1500 220"
            fill="none"
            stroke="#3B82F6"
            strokeWidth="2"
            className="animate-route-flow"
          />
          <path
            d="M -40 240 Q 420 540 860 320 T 1500 640"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="1.6"
            className="animate-route-flow-slow"
          />
          <path
            d="M 120 920 Q 520 580 940 620 T 1460 360"
            fill="none"
            stroke="#60A5FA"
            strokeWidth="1.3"
            className="animate-route-flow"
          />

          <circle cx="240" cy="480" r="5" fill="#60A5FA" className="animate-node-pulse" />
          <circle cx="1180" cy="340" r="5" fill="#38BDF8" className="animate-node-pulse" />
          <circle cx="380" cy="395" r="4" fill="#93C5FD" className="animate-node-pulse" />
          <circle cx="1060" cy="565" r="4" fill="#60A5FA" className="animate-node-pulse" />
        </svg>
      </div>

      {/* Centered Dark Frosted Glass Login Form */}
      <div className="animate-fade-up relative z-10 w-full max-w-[430px]">
        <div
          className="rounded-[28px] border border-white/15 bg-[#0D1528]/85 p-8 backdrop-blur-2xl sm:p-9"
          style={{
            boxShadow:
              "0 1px 0 rgba(255, 255, 255, 0.08) inset, 0 30px 70px -18px rgba(2, 6, 23, 0.9)",
          }}
        >
          {/* Brand Emblem */}
          <div className="mb-7 flex flex-col items-center text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-600/40">
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M4 17l5-5 4 4 7-9" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="20" cy="7" r="2" fill="currentColor" stroke="none" />
              </svg>
            </div>
            <h1 className="mt-4 text-2xl font-bold tracking-tight text-white">
              LogiPredict <span className="text-blue-400">AI</span>
            </h1>
            <p className="mt-1 text-xs font-medium text-slate-400">
              {mode === "login"
                ? "Sign in to your logistics intelligence platform"
                : "Create a new workspace account"}
            </p>
          </div>

          {/* Mode Toggle */}
          <div className="mb-6 grid grid-cols-2 rounded-full border border-white/10 bg-[#060B18]/80 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`rounded-full py-2.5 transition-all ${
                mode === "login"
                  ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-600/30"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError(null);
              }}
              className={`rounded-full py-2.5 transition-all ${
                mode === "register"
                  ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-600/30"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Register
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-2xl border border-red-500/30 bg-red-500/15 px-4 py-3 text-xs font-medium text-red-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Full Name
                </label>
                <div className="relative">
                  <User className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Jane Doe"
                    className="input-modern pl-10"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">Email</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@logipredict.ai"
                  className="input-modern pl-10"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">Password</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={mode === "register" ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="input-modern pl-10 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-2.5 rounded-lg p-1 text-slate-400 hover:text-white"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={submitting} className="btn-primary mt-2 w-full py-3">
              <span>{submitting ? "Signing in..." : mode === "login" ? "Sign In" : "Create Account"}</span>
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>
        </div>

        <p className="mt-5 text-center text-xs text-slate-500">
          LogiPredict AI · ML Delay Intelligence &amp; MLOps Platform
        </p>
      </div>
    </div>
  );
}
