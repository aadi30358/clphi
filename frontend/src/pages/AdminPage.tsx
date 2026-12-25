import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, ToggleLeft, ToggleRight } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useToast } from '../lib/toast';

export default function AdminPage() {
  const [overview, setOverview] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [flags, setFlags] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const { toast } = useToast();

  const loadAll = () => {
    apiFetch('/api/admin/overview').then(setOverview).catch((e) => toast(e.message, 'error'));
    apiFetch<{ users: any[] }>('/api/admin/users').then((d) => setUsers(d.users)).catch(() => {});
    apiFetch<{ flags: any[] }>('/api/admin/feature-flags').then((d) => setFlags(d.flags)).catch(() => {});
    apiFetch<{ jobs: any[] }>('/api/admin/jobs').then((d) => setJobs(d.jobs)).catch(() => {});
  };

  useEffect(loadAll, []);

  const toggleFlag = async (id: string, enabled: boolean) => {
    await apiFetch(`/api/admin/feature-flags/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ enabled: !enabled }),
    });
    toast('Feature flag updated.', 'success');
    loadAll();
  };

  const m = overview?.metrics || {};

  return (
    <div className="min-h-screen bg-surface text-ink p-6 lg:p-10">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink mb-2">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Dashboard
            </Link>
            <h1 className="font-display text-2xl font-bold flex items-center gap-2">
              <ShieldCheck className="h-6 w-6 text-amber-400" /> Admin Panel
            </h1>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Total Users', value: m.total_users ?? 0 },
            { label: 'Total Videos', value: m.total_videos ?? 0 },
            { label: 'Clips Generated', value: m.total_clips ?? 0 },
            { label: 'Failed Jobs', value: m.failed_jobs ?? 0 },
            { label: 'Active Users', value: m.active_users ?? 0 },
            { label: 'Total Projects', value: m.total_projects ?? 0 },
            { label: 'Storage Used (MB)', value: m.storage_mb ?? 0 },
            { label: 'Verified Revenue', value: `$${m.verified_revenue ?? 0}` },
          ].map((stat) => (
            <div key={stat.label} className="rounded-2xl border border-line bg-surface-elevated p-5">
              <div className="text-xs text-ink-muted">{stat.label}</div>
              <div className="mt-2 font-display text-2xl font-extrabold">{stat.value}</div>
            </div>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-line bg-surface-elevated p-5">
            <h2 className="font-semibold mb-3">Feature Flags</h2>
            <div className="space-y-2.5">
              {flags.map((f) => (
                <div key={f.id} className="flex items-center justify-between rounded-xl border border-line bg-surface p-3">
                  <div>
                    <div className="text-sm font-semibold">{f.name}</div>
                    <div className="text-xs text-ink-subtle">{f.description}</div>
                  </div>
                  <button onClick={() => toggleFlag(f.id, f.enabled)} className="text-brand-400">
                    {f.enabled ? <ToggleRight className="h-6 w-6" /> : <ToggleLeft className="h-6 w-6 text-ink-subtle" />}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-surface-elevated p-5">
            <h2 className="font-semibold mb-3">Registered Users</h2>
            <div className="space-y-2 text-xs">
              {users.map((u) => (
                <div key={u.id} className="flex items-center justify-between border-b border-line pb-2">
                  <div>
                    <div className="font-semibold">{u.email}</div>
                    <div className="text-ink-subtle">{u.credits} credits</div>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full ${u.is_active ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'}`}>
                    {u.is_active ? 'Active' : 'Suspended'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-surface-elevated p-5">
          <h2 className="font-semibold mb-3">Recent Processing Jobs</h2>
          {jobs.length === 0 ? (
            <p className="text-xs text-ink-muted">No jobs recorded yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {jobs.map((j) => (
                <div key={j.id} className="flex items-center justify-between border-b border-line pb-2">
                  <span className="truncate max-w-md">{j.status} — {j.current_step}</span>
                  <span>{j.progress}%</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
