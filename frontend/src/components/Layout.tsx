import { useEffect, useState, type FormEvent } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  BarChart3,
  Bell,
  Boxes,
  BrainCircuit,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageSearch,
  Search,
  Settings,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  adminOnly?: boolean;
}

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Operations",
    items: [
      { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
      { to: "/shipments", label: "Shipments", icon: PackageSearch },
      { to: "/analytics", label: "Analytics", icon: BarChart3 },
    ],
  },
  {
    title: "Intelligence",
    items: [
      { to: "/predict", label: "Delay Studio", icon: Sparkles },
      { to: "/predictions", label: "Predictions", icon: History },
      { to: "/explainability", label: "SHAP Insights", icon: BrainCircuit },
    ],
  },
  {
    title: "MLOps",
    items: [
      { to: "/models", label: "Model Registry", icon: Boxes },
      { to: "/mlops", label: "Pipelines", icon: Activity },
      { to: "/notifications", label: "Alerts", icon: Bell },
    ],
  },
  {
    title: "Workspace",
    items: [
      { to: "/users", label: "Team & Roles", icon: Users, adminOnly: true },
      { to: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [quickSearch, setQuickSearch] = useState("");

  useEffect(() => {
    api
      .listNotifications(true)
      .then((items) => setUnreadCount(items.length))
      .catch(() => {});
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const handleQuickSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = quickSearch.trim();
    if (!q) return;
    navigate(`/shipments?search=${encodeURIComponent(q)}`);
    setQuickSearch("");
  };

  const initials = (user?.full_name || "LP")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const currentPageLabel =
    ALL_NAV_ITEMS.find((n) =>
      n.end ? location.pathname === n.to : location.pathname.startsWith(n.to)
    )?.label || "Overview";

  return (
    <div className="relative flex min-h-screen overflow-x-clip bg-[#060B18] text-slate-100">
      {/* Subtle Ambient Animated Dark Backdrop */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div
          className="animate-orb-a absolute -left-32 -top-32 h-[520px] w-[520px] rounded-full opacity-20 blur-3xl"
          style={{ background: "radial-gradient(circle, #2563EB 0%, transparent 70%)" }}
        />
        <div
          className="animate-orb-b absolute -bottom-36 -right-28 h-[560px] w-[560px] rounded-full opacity-15 blur-3xl"
          style={{ background: "radial-gradient(circle, #0EA5E9 0%, transparent 70%)" }}
        />
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage: "radial-gradient(rgba(148, 163, 184, 0.8) 1px, transparent 1px)",
            backgroundSize: "32px 32px",
          }}
        />
      </div>

      {/* Mobile Backdrop Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Dark Glass Rounded Floating Sidebar with Generous Margins & Width */}
      <div className="relative z-40 lg:py-4 lg:pl-4">
        <aside
          className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border border-white/[0.08] bg-[#0B1224]/90 text-slate-200 backdrop-blur-2xl transition-transform duration-300 lg:sticky lg:top-4 lg:h-[calc(100vh-2rem)] lg:rounded-[26px] lg:translate-x-0 ${
            mobileOpen ? "translate-x-0" : "-translate-x-full"
          }`}
          style={{
            boxShadow:
              "0 1px 0 rgba(255,255,255,0.05) inset, 0 24px 48px -20px rgba(2,6,23,0.9)",
          }}
        >
          {/* Brand Header */}
          <div className="flex h-[76px] items-center justify-between border-b border-white/[0.07] px-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-600/35">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M4 17l5-5 4 4 7-9" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx="20" cy="7" r="2" fill="currentColor" stroke="none" />
                </svg>
              </div>
              <div>
                <span className="text-[15px] font-bold tracking-tight text-white">
                  LogiPredict <span className="text-blue-400">AI</span>
                </span>
                <p className="text-xs text-slate-400">Supply Chain OS</p>
              </div>
            </div>
            <button
              className="rounded-xl p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
              onClick={() => setMobileOpen(false)}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Nav Groups */}
          <nav className="flex-1 space-y-5 overflow-y-auto px-3.5 py-5">
            {NAV_GROUPS.map((group) => {
              const visibleItems = group.items.filter(
                (item) => !item.adminOnly || user?.role === "admin"
              );
              if (visibleItems.length === 0) return null;
              return (
                <div key={group.title}>
                  <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {group.title}
                  </p>
                  <div className="space-y-1">
                    {visibleItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          end={item.end}
                          onClick={() => setMobileOpen(false)}
                          className={({ isActive }) =>
                            `flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-all duration-200 ${
                              isActive
                                ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-600/30"
                                : "text-slate-400 hover:bg-white/[0.06] hover:text-white"
                            }`
                          }
                        >
                          <span className="flex items-center gap-3">
                            <Icon className="h-4 w-4 shrink-0" strokeWidth={1.9} />
                            <span>{item.label}</span>
                          </span>
                          {item.to === "/notifications" && unreadCount > 0 && (
                            <span className="rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-bold leading-none text-white shadow-sm shadow-red-500/40">
                              {unreadCount}
                            </span>
                          )}
                        </NavLink>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </nav>

          {/* Profile Footer */}
          <div className="border-t border-white/[0.07] p-3.5">
            <div className="flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.04] p-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-xs font-bold text-white shadow-md shadow-blue-600/25">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-white">{user?.full_name}</p>
                <p className="truncate text-xs capitalize text-slate-400">{user?.role}</p>
              </div>
              <button
                onClick={handleLogout}
                title="Sign Out"
                className="rounded-xl p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Main Content */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-20 px-4 pt-4 lg:px-8">
          <header
            className="mx-auto flex h-[76px] max-w-[1440px] items-center justify-between gap-4 rounded-[24px] border border-white/[0.08] bg-[#0B1224]/85 px-5 backdrop-blur-2xl lg:px-7"
            style={{
              boxShadow:
                "0 1px 0 rgba(255,255,255,0.05) inset, 0 18px 36px -20px rgba(2,6,23,0.9)",
            }}
          >
            <div className="flex items-center gap-3">
              <button
                className="rounded-xl border border-white/10 bg-white/[0.04] p-2 text-slate-300 hover:bg-white/10 lg:hidden"
                onClick={() => setMobileOpen(true)}
              >
                <Menu className="h-4 w-4" />
              </button>
              <div>
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400 shadow-sm shadow-emerald-400/60" />
                  <p className="text-xs font-medium text-slate-400">LogiPredict Workspace</p>
                </div>
                <h2 className="text-base font-bold tracking-tight text-white">
                  {currentPageLabel}
                </h2>
              </div>
            </div>

            {/* Pill Command Search */}
            <form onSubmit={handleQuickSearch} className="hidden max-w-sm flex-1 md:block">
              <div className="relative">
                <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  value={quickSearch}
                  onChange={(e) => setQuickSearch(e.target.value)}
                  placeholder="Search orders, destinations, categories..."
                  className="w-full rounded-full border border-white/10 bg-[#060B18]/80 py-2 pl-10 pr-4 text-xs font-medium text-slate-100 placeholder:text-slate-500 transition focus:border-blue-500 focus:bg-[#081021] focus:outline-none focus:ring-4 focus:ring-blue-500/15"
                />
              </div>
            </form>

            <div className="flex items-center gap-2.5">
              <NavLink to="/notifications" className="btn-secondary py-2 text-xs">
                <Bell className="h-4 w-4 text-slate-300" />
                <span className="hidden sm:inline">Alerts</span>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </NavLink>
              <NavLink to="/predict" className="btn-primary py-2 text-xs">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Predict Delay</span>
              </NavLink>
            </div>
          </header>
        </div>

        <main
          key={location.pathname}
          className="animate-fade-up mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 lg:px-8"
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
