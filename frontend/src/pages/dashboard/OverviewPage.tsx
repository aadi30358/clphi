import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Film,
  FolderKanban,
  Scissors,
  Sparkles,
  Upload,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';

export default function OverviewPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/api/dashboard/overview')
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="text-sm text-ink-muted py-12 text-center">Loading dashboard overview...</div>;
  }

  const stats = data?.stats || { total_projects: 0, videos_processed: 0, clips_generated: 0, credits_remaining: 0 };
  const caps = data?.capabilities || {};
  const missingDeps: string[] = [];
  if (!caps.ffmpeg) missingDeps.push('FFmpeg / FFprobe');
  if (!caps.faster_whisper) missingDeps.push('faster-whisper');
  if (!caps.gemini_configured) missingDeps.push('GEMINI_API_KEY');

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold">Dashboard Overview</h1>
          <p className="text-sm text-ink-muted">Track your projects, processing jobs, clips, and remaining credits.</p>
        </div>
        <Link to="/dashboard/create" className="btn-primary w-fit">
          <Upload className="h-4 w-4" /> New Clip Project
        </Link>
      </div>

      {missingDeps.length > 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm">
          <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-amber-300">Processing environment notice</div>
            <p className="text-xs text-ink-muted mt-0.5">
              Missing optional local tools/keys: <strong className="text-ink">{missingDeps.join(', ')}</strong>.
              Uploads, projects, captions, brand kits, scheduling, and billing work immediately. Configure these in{' '}
              <code>backend/.env</code> to run full local video rendering and Gemini highlight detection.
            </p>
          </div>
        </div>
      )}

      {/* Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total Projects', value: stats.total_projects, icon: FolderKanban, color: 'text-brand-400' },
          { label: 'Videos Uploaded', value: stats.videos_processed, icon: Film, color: 'text-cyan-400' },
          { label: 'Clips Generated', value: stats.clips_generated, icon: Scissors, color: 'text-emerald-400' },
          { label: 'Credits Remaining', value: stats.credits_remaining, icon: Sparkles, color: 'text-amber-400' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="rounded-2xl border border-line bg-surface-elevated p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-ink-muted">{label}</span>
              <Icon className={`h-4 w-4 ${color}`} />
            </div>
            <div className="mt-3 font-display text-3xl font-extrabold">{value}</div>
          </div>
        ))}
      </div>

      {/* Recent Projects & Active Jobs */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-line bg-surface-elevated p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">Recent Projects</h2>
            <Link to="/dashboard/projects" className="text-xs font-medium text-brand-400 hover:underline flex items-center gap-1">
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          {(data?.recent_projects || []).length === 0 ? (
            <div className="py-10 text-center text-sm text-ink-muted">
              No projects yet. <Link to="/dashboard/create" className="text-brand-400 hover:underline">Create your first project</Link>.
            </div>
          ) : (
            <div className="space-y-2.5">
              {data.recent_projects.map((p: any) => (
                <Link
                  key={p.id}
                  to={`/dashboard/projects/${p.id}`}
                  className="flex items-center justify-between rounded-xl border border-line bg-surface p-3 hover:border-brand-500/40 transition"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{p.title}</div>
                    <div className="text-xs text-ink-subtle">{p.aspect_ratio} • {p.clip_count} clips • {p.status}</div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-ink-subtle shrink-0" />
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-line bg-surface-elevated p-5">
          <h2 className="font-semibold mb-4">Processing Jobs</h2>
          {(data?.jobs || []).length === 0 ? (
            <div className="py-10 text-center text-sm text-ink-muted">
              No background jobs have been queued yet.
            </div>
          ) : (
            <div className="space-y-3">
              {data.jobs.map((j: any) => (
                <div key={j.id} className="rounded-xl border border-line bg-surface p-3.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>{j.status}</span>
                    <span>{j.progress}%</span>
                  </div>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-surface-muted overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${j.status === 'Failed' ? 'bg-rose-500' : j.status === 'Completed' ? 'bg-emerald-500' : 'bg-brand-500'}`}
                      style={{ width: `${j.progress}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-ink-subtle truncate">{j.error_message || j.current_step}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* System Status Summary */}
      <div className="rounded-2xl border border-line bg-surface-elevated p-5">
        <h2 className="font-semibold mb-3">Connected Capabilities</h2>
        <div className="flex flex-wrap gap-2">
          {Object.entries(caps).map(([k, v]) => (
            <span
              key={k}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                v
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                  : 'border-line bg-surface-muted text-ink-subtle'
              }`}
            >
              <CheckCircle2 className={`h-3 w-3 ${v ? 'text-emerald-400' : 'opacity-40'}`} />
              {k.replace(/_/g, ' ')}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
