interface CircularRingProps {
  percentage: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColor?: string;
  label?: string;
  sublabel?: string;
  dark?: boolean;
}

export function CircularRing({
  percentage,
  size = 148,
  strokeWidth = 11,
  color = "#3B82F6",
  trackColor = "rgba(255,255,255,0.12)",
  label,
  sublabel,
  dark = true,
}: CircularRingProps) {
  const clamped = Math.max(0, Math.min(100, percentage));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1)" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span
          className={`text-2xl font-bold tracking-tight tabular-nums ${
            dark ? "text-white" : "text-slate-900"
          }`}
        >
          {label ?? `${clamped.toFixed(1)}%`}
        </span>
        {sublabel && (
          <span className={`mt-0.5 text-[11px] font-medium ${dark ? "text-slate-300" : "text-slate-500"}`}>
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
}
