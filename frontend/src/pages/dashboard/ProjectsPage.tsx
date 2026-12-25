import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, FolderKanban, Plus, RefreshCw, Scissors, Trash2 } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useToast } from '../../lib/toast';

export function ProjectsListPage() {
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const load = () => {
    setLoading(true);
    apiFetch<{ projects: any[] }>('/api/projects')
      .then((d) => setProjects(d.projects))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/api/projects/${id}`, { method: 'DELETE' });
      setProjects((prev) => prev.filter((p) => p.id !== id));
      toast('Project deleted.', 'success');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold">My Projects</h1>
          <p className="text-sm text-ink-muted">All private video projects belonging to your account.</p>
        </div>
        <Link to="/dashboard/create" className="btn-primary">
          <Plus className="h-4 w-4" /> New Project
        </Link>
      </div>

      {loading ? (
        <div className="text-sm text-ink-muted py-12 text-center">Loading projects...</div>
      ) : projects.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface-elevated p-12 text-center">
          <FolderKanban className="h-10 w-10 text-ink-subtle mx-auto mb-3" />
          <p className="font-semibold">No projects yet</p>
          <p className="text-sm text-ink-muted mt-1">Upload a video or validate a link to create your first project.</p>
          <Link to="/dashboard/create" className="btn-primary mt-5">Create Clips</Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => (
            <div key={p.id} className="rounded-2xl border border-line bg-surface-elevated p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-brand-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-brand-400 uppercase">{p.status}</span>
                  <span className="text-xs text-ink-subtle">{p.aspect_ratio}</span>
                </div>
                <Link to={`/dashboard/projects/${p.id}`} className="mt-3 block font-semibold hover:text-brand-400 transition">
                  {p.title}
                </Link>
                <p className="mt-1 text-xs text-ink-muted">{p.source_count} source(s) • {p.clip_count} clip(s)</p>
              </div>
              <div className="flex items-center justify-between border-t border-line pt-3">
                <Link to={`/dashboard/projects/${p.id}`} className="text-xs font-semibold text-brand-400 hover:underline">
                  Open workspace
                </Link>
                <button onClick={() => handleDelete(p.id)} className="text-ink-subtle hover:text-rose-400">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProjectDetailPage() {
  const { projectId } = useParams();
  const [detail, setDetail] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const load = () => {
    apiFetch(`/api/projects/${projectId}`)
      .then(setDetail)
      .catch((err) => toast(err.message, 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [projectId]);

  if (loading) return <div className="py-12 text-center text-sm text-ink-muted">Loading project...</div>;
  if (!detail) return <div className="py-12 text-center text-sm text-ink-muted">Project not found.</div>;

  const { project, sources, jobs, clips, transcript } = detail;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <Link to="/dashboard/projects" className="inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink mb-2">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to projects
          </Link>
          <h1 className="font-display text-2xl font-bold">{project.title}</h1>
          <p className="text-xs text-ink-muted mt-0.5">Language: {project.language.toUpperCase()} • Aspect Ratio: {project.aspect_ratio} • Status: {project.status}</p>
        </div>
        <button onClick={load} className="btn-secondary text-xs">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh Status
        </button>
      </div>

      {/* Processing Jobs */}
      {jobs.length > 0 && (
        <div className="rounded-2xl border border-line bg-surface-elevated p-5 space-y-3">
          <h2 className="font-semibold">Processing Pipeline</h2>
          {jobs.map((j: any) => (
            <div key={j.id} className="rounded-xl border border-line bg-surface p-4">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>{j.status}</span>
                <span>{j.progress}%</span>
              </div>
              <div className="mt-2 h-2 rounded-full bg-surface-muted overflow-hidden">
                <div
                  className={`h-full transition-all ${j.status === 'Failed' ? 'bg-rose-500' : j.status === 'Completed' ? 'bg-emerald-500' : 'bg-brand-500'}`}
                  style={{ width: `${j.progress}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-ink-muted">{j.current_step}</p>
              {j.error_message && (
                <div className="mt-2 flex items-start gap-2 rounded-lg bg-rose-500/10 border border-rose-500/20 p-2.5 text-xs text-rose-300">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{j.error_message}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Sources */}
      <div className="rounded-2xl border border-line bg-surface-elevated p-5">
        <h2 className="font-semibold mb-3">Source Videos ({sources.length})</h2>
        {sources.length === 0 ? (
          <p className="text-sm text-ink-muted">No source video attached yet.</p>
        ) : (
          <div className="space-y-2">
            {sources.map((s: any) => (
              <div key={s.id} className="flex items-center justify-between rounded-xl border border-line bg-surface p-3 text-xs">
                <span className="truncate font-medium">{s.original_filename || s.source_url}</span>
                <span className="text-ink-subtle">{s.platform} {s.duration_seconds ? `• ${Math.round(s.duration_seconds)}s` : ''}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Clips */}
      <div className="rounded-2xl border border-line bg-surface-elevated p-5">
        <h2 className="font-semibold mb-3">Generated Clips ({clips.length})</h2>
        {clips.length === 0 ? (
          <div className="py-8 text-center text-sm text-ink-muted">
            <Scissors className="h-7 w-7 mx-auto mb-2 text-ink-subtle" />
            No clips generated yet. Clips appear here once FFmpeg, faster-whisper, and Gemini complete processing.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {clips.map((c: any) => (
              <div key={c.id} className="rounded-xl border border-line bg-surface p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-brand-400">{c.aspect_ratio}</span>
                  {c.highlight_score != null && (
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-emerald-400 font-semibold">
                      Score {Math.round(c.highlight_score)}
                    </span>
                  )}
                </div>
                <h3 className="font-semibold text-sm">{c.title}</h3>
                <p className="text-xs text-ink-muted line-clamp-2">{c.description}</p>
                <div className="text-[11px] text-ink-subtle">
                  {c.start_time.toFixed(1)}s – {c.end_time.toFixed(1)}s ({c.duration_seconds.toFixed(1)}s)
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Transcript */}
      {transcript && (
        <div className="rounded-2xl border border-line bg-surface-elevated p-5">
          <h2 className="font-semibold mb-3">Transcript ({transcript.language.toUpperCase()})</h2>
          <p className="text-sm text-ink-muted leading-relaxed">{transcript.full_text}</p>
        </div>
      )}
    </div>
  );
}
