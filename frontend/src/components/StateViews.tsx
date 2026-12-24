import { AlertTriangle, Loader2 } from "lucide-react";

export function LoadingState({ label = "Loading live telemetry..." }: { label?: string }) {
  return (
    <div className="space-y-4 animate-fade-up">
      <div className="card-surface flex items-center gap-2.5 px-5 py-4 text-slate-300">
        <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
        <span className="text-sm font-semibold">{label}</span>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-28 animate-pulse rounded-[24px] border border-white/[0.08] bg-[#0D1528]/70 p-6"
          >
            <div className="h-3 w-24 rounded-full bg-white/10" />
            <div className="mt-4 h-7 w-32 rounded-full bg-white/10" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-red-500/30 bg-red-500/15 px-4 py-3.5 text-sm font-medium text-red-200">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-red-500/20">
        <AlertTriangle className="h-4 w-4 text-red-400" />
      </div>
      <span>{message}</span>
    </div>
  );
}
