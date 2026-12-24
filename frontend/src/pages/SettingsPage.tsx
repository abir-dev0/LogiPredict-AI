import { API_BASE_URL } from "../api/client";
import { useAuth } from "../context/AuthContext";

export function SettingsPage() {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Platform Settings</h1>
        <p className="text-sm text-slate-400">Account profile and active backend configuration.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="card-surface animate-fade-up p-6">
          <h2 className="mb-4 text-base font-bold text-white">Authenticated Profile</h2>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between rounded-2xl border border-white/[0.06] bg-white/[0.03] px-4 py-3">
              <dt className="text-slate-400">Full Name</dt>
              <dd className="font-bold text-white">{user?.full_name}</dd>
            </div>
            <div className="flex justify-between rounded-2xl border border-white/[0.06] bg-white/[0.03] px-4 py-3">
              <dt className="text-slate-400">Email</dt>
              <dd className="text-slate-200">{user?.email}</dd>
            </div>
            <div className="flex justify-between rounded-2xl border border-white/[0.06] bg-white/[0.03] px-4 py-3">
              <dt className="text-slate-400">Role</dt>
              <dd className="rounded-full bg-blue-500/20 px-3 py-0.5 text-xs font-bold uppercase text-blue-300 ring-1 ring-inset ring-blue-500/30">
                {user?.role}
              </dd>
            </div>
          </dl>
        </div>

        <div className="card-surface animate-fade-up stagger-1 p-6">
          <h2 className="mb-4 text-base font-bold text-white">Service Endpoints</h2>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between rounded-2xl border border-white/[0.06] bg-white/[0.03] px-4 py-3">
              <dt className="text-slate-400">FastAPI Base URL</dt>
              <dd className="font-mono text-xs text-slate-200">{API_BASE_URL}</dd>
            </div>
            <div className="flex justify-between rounded-2xl border border-white/[0.06] bg-white/[0.03] px-4 py-3">
              <dt className="text-slate-400">Swagger Docs</dt>
              <dd>
                <a
                  href={`${API_BASE_URL}/docs`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-blue-400 hover:text-blue-300 hover:underline"
                >
                  Open /docs →
                </a>
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
