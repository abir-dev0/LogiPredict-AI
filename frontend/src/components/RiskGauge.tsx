interface RiskGaugeProps {
  probability: number;
  threshold: number;
  riskLevel: string;
}

export function RiskGauge({ probability, threshold, riskLevel }: RiskGaugeProps) {
  const pct = Math.max(0, Math.min(100, probability * 100));
  const thrPct = Math.max(0, Math.min(100, threshold * 100));

  const radius = 74;
  const circumference = Math.PI * radius;
  const strokeDashoffset = circumference - (pct / 100) * circumference;

  const color =
    riskLevel === "high"
      ? "#F87171"
      : riskLevel === "medium"
      ? "#FB923C"
      : "#34D399";

  const thrAngle = Math.PI * (1 - thrPct / 100);
  const thrX = 95 + radius * Math.cos(thrAngle);
  const thrY = 92 - radius * Math.sin(thrAngle);

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 190 110" className="w-56 overflow-visible">
        <defs>
          <linearGradient id="gaugeTrack" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#34D399" stopOpacity="0.25" />
            <stop offset="55%" stopColor="#FB923C" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#F87171" stopOpacity="0.25" />
          </linearGradient>
        </defs>
        {/* Track */}
        <path
          d="M 21 92 A 74 74 0 0 1 169 92"
          fill="none"
          stroke="url(#gaugeTrack)"
          strokeWidth="14"
          strokeLinecap="round"
        />
        {/* Active Arc */}
        <path
          d="M 21 92 A 74 74 0 0 1 169 92"
          fill="none"
          stroke={color}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          style={{ transition: "stroke-dashoffset 500ms ease-out, stroke 300ms ease" }}
        />
        {/* Threshold marker */}
        <circle cx={thrX} cy={thrY} r="4.5" fill="#0B1224" stroke="#ffffff" strokeWidth="2" />
        <text
          x="95"
          y="78"
          textAnchor="middle"
          className="fill-white text-[26px] font-extrabold tabular-nums"
        >
          {pct.toFixed(1)}%
        </text>
        <text x="95" y="96" textAnchor="middle" className="fill-slate-400 text-[10px] font-semibold">
          DELAY PROBABILITY
        </text>
      </svg>
    </div>
  );
}
