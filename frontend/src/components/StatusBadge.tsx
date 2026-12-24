export function RiskBadge({ risk }: { risk: string }) {
  const normalized = risk.toLowerCase();
  const isDanger = normalized === "high" || normalized === "critical" || normalized === "failed";
  const isWarn =
    normalized === "medium" || normalized === "warning" || normalized === "validation_failed";

  const styles = isDanger
    ? "bg-red-500/15 text-red-300 ring-red-500/30"
    : isWarn
    ? "bg-orange-500/15 text-orange-300 ring-orange-500/30"
    : "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30";

  const dot = isDanger ? "bg-red-400" : isWarn ? "bg-orange-400" : "bg-emerald-400";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${styles}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {risk.replace(/_/g, " ")}
    </span>
  );
}

export function DeliveryStatusBadge({ status }: { status: string }) {
  const s = status.toLowerCase();
  const styles = s.includes("late")
    ? "bg-red-500/15 text-red-300 ring-red-500/30"
    : s.includes("cancel")
    ? "bg-orange-500/15 text-orange-300 ring-orange-500/30"
    : s.includes("advance") || s.includes("on time")
    ? "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30"
    : "bg-blue-500/15 text-blue-300 ring-blue-500/30";

  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${styles}`}
    >
      {status}
    </span>
  );
}
