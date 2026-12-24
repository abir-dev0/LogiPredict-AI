import { useEffect, useState } from "react";
import { api, ApiError } from "../api/client";
import { ErrorBanner, LoadingState } from "../components/StateViews";
import type { User, UserRole } from "../types/api";

export function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadUsers = () => {
    setLoading(true);
    api
      .listUsers()
      .then((res) => {
        setUsers(res);
        setError(null);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : "Failed to load users."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleRoleChange = async (userId: number, role: UserRole) => {
    try {
      await api.updateUserRole(userId, role);
      loadUsers();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update role.");
    }
  };

  const handleToggleActive = async (u: User) => {
    try {
      await api.updateUserRole(u.id, u.role, !u.is_active);
      loadUsers();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update account status.");
    }
  };

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">
          User &amp; Role Management
        </h1>
        <p className="text-sm text-slate-400">
          Manage platform access roles (Admin, Operator, Analyst).
        </p>
      </div>

      {error && <ErrorBanner message={error} />}

      <div className="card-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/[0.08] bg-white/[0.03] text-xs font-semibold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-5 py-3.5">Name</th>
                <th className="px-5 py-3.5">Email</th>
                <th className="px-5 py-3.5">Role</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {users.map((u) => (
                <tr key={u.id} className="transition-colors hover:bg-white/[0.04]">
                  <td className="px-5 py-3.5 font-bold text-white">{u.full_name}</td>
                  <td className="px-5 py-3.5 text-slate-300">{u.email}</td>
                  <td className="px-5 py-3.5">
                    <select
                      value={u.role}
                      onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                      className="input-modern w-auto py-1.5 text-xs font-semibold"
                    >
                      <option value="admin">admin</option>
                      <option value="operator">operator</option>
                      <option value="analyst">analyst</option>
                    </select>
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${
                        u.is_active
                          ? "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30"
                          : "bg-red-500/15 text-red-300 ring-red-500/30"
                      }`}
                    >
                      {u.is_active ? "Active" : "Disabled"}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button onClick={() => handleToggleActive(u)} className="btn-secondary px-3.5 py-1 text-xs">
                      {u.is_active ? "Disable" : "Enable"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
