import type { ReactNode } from "react";

interface KpiCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  accent?: "navy" | "blue" | "green" | "orange" | "red";
  icon?: ReactNode;
  progress?: number;
}

const ACCENT_STYLES: Record<
  NonNullable<KpiCardProps["accent"]>,
  { dot: string; icon: string; bar: string }
> = {
  navy: { dot: "bg-indigo-400", icon: "text-indigo-300 bg-indigo-500/15", bar: "bg-indigo-500" },
  blue: { dot: "bg-blue-400", icon: "text-blue-300 bg-blue-500/15", bar: "bg-blue-500" },
  green: { dot: "bg-emerald-400", icon: "text-emerald-300 bg-emerald-500/15", bar: "bg-emerald-500" },
  orange: { dot: "bg-orange-400", icon: "text-orange-300 bg-orange-500/15", bar: "bg-orange-500" },
  red: { dot: "bg-red-400", icon: "text-red-300 bg-red-500/15", bar: "bg-red-500" },
};

export function KpiCard({
  label,
  value,
  sublabel,
  accent = "blue",
  icon,
  progress,
}: KpiCardProps) {
  const s = ACCENT_STYLES[accent];
  return (
    <div className="card-surface p-5 hover:-translate-y-1">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${s.dot}`} />
            <p className="truncate text-xs font-semibold text-slate-400">{label}</p>
          </div>
          <p className="mt-2.5 text-2xl font-bold tracking-tight text-white tabular-nums">
            {value}
          </p>
          {sublabel && <p className="mt-1 truncate text-xs text-slate-400">{sublabel}</p>}
        </div>
        {icon && (
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${s.icon}`}>
            {icon}
          </div>
        )}
      </div>
      {typeof progress === "number" && (
        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
          <div
            className={`h-full rounded-full transition-all duration-500 ${s.bar}`}
            style={{ width: `${Math.max(4, Math.min(100, progress))}%` }}
          />
        </div>
      )}
    </div>
  );
}
