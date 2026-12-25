import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Link2, Upload, AlertCircle } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useToast } from '../../lib/toast';

export default function CreateClipsPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [tab, setTab] = useState<'upload' | 'url'>(searchParams.get('url') ? 'url' : 'upload');
  const [title, setTitle] = useState('');
  const [language, setLanguage] = useState('en');
  const [aspectRatio, setAspectRatio] = useState('9:16');
  const [url, setUrl] = useState(searchParams.get('url') || '');
  const [urlResult, setUrlResult] = useState<any>(null);
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const q = searchParams.get('url');
    if (q) {
      setUrl(q);
      setTab('url');
    }
  }, [searchParams]);

  const handleValidateUrl = async () => {
    if (!url.trim()) return;
    try {
      const res = await apiFetch('/api/videos/validate-url', {
        method: 'POST',
        body: JSON.stringify({ url }),
      });
      setUrlResult(res);
      if (res.valid && res.title && !title) setTitle(res.title);
      if (!res.valid) toast(res.error || 'Unsupported URL', 'error');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast('Please enter a project title.', 'error');
      return;
    }
    if (tab === 'upload' && !file) {
      toast('Please select an MP4, MOV, or WebM video file.', 'error');
      return;
    }
    if (tab === 'url' && !url.trim()) {
      toast('Please enter a video URL.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const created = await apiFetch<any>('/api/projects', {
        method: 'POST',
        body: JSON.stringify({
          title,
          language,
          aspect_ratio: aspectRatio,
          source_url: tab === 'url' ? url : undefined,
        }),
      });
      const projectId = created.project.id;

      if (tab === 'upload' && file) {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('auto_process', 'true');
        await apiFetch(`/api/projects/${projectId}/upload`, {
          method: 'POST',
          body: fd,
        });
        toast('Video uploaded and processing job started.', 'success');
      } else {
        toast('Project created from validated URL metadata.', 'success');
      }
      navigate(`/dashboard/projects/${projectId}`);
    } catch (err: any) {
      toast(err.message || 'Could not create project.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Create Clips</h1>
        <p className="text-sm text-ink-muted">Upload an authorized video file or validate a supported platform URL.</p>
      </div>

      <div className="inline-flex rounded-xl border border-line bg-surface-elevated p-1">
        <button
          onClick={() => setTab('upload')}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${tab === 'upload' ? 'bg-brand-500 text-white' : 'text-ink-muted'}`}
        >
          <Upload className="h-4 w-4" /> Direct Video Upload
        </button>
        <button
          onClick={() => setTab('url')}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${tab === 'url' ? 'bg-brand-500 text-white' : 'text-ink-muted'}`}
        >
          <Link2 className="h-4 w-4" /> Validate Platform URL
        </button>
      </div>

      <form onSubmit={handleSubmit} className="rounded-2xl border border-line bg-surface-elevated p-6 space-y-5">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-ink-muted">Project Title</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Founder Podcast Ep. 14 Highlights"
            className="input-field"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ink-muted">Transcription Language</label>
            <select value={language} onChange={(e) => setLanguage(e.target.value)} className="input-field">
              <option value="en">English</option>
              <option value="hi">Hindi</option>
              <option value="te">Telugu</option>
              <option value="auto">Auto-detect</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ink-muted">Target Aspect Ratio</label>
            <select value={aspectRatio} onChange={(e) => setAspectRatio(e.target.value)} className="input-field">
              <option value="9:16">9:16 (Reels, Shorts, TikTok)</option>
              <option value="1:1">1:1 (Square Feed)</option>
              <option value="16:9">16:9 (Landscape)</option>
            </select>
          </div>
        </div>

        {tab === 'upload' ? (
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ink-muted">Video File (MP4, MOV, WebM • max 500MB)</label>
            <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-line bg-surface p-8 text-center cursor-pointer hover:border-brand-500/50 transition">
              <Upload className="h-8 w-8 text-brand-400 mb-2" />
              <span className="text-sm font-semibold">{file ? file.name : 'Click to choose a video file'}</span>
              <span className="mt-1 text-xs text-ink-subtle">
                {file ? `${(file.size / (1024 * 1024)).toFixed(2)} MB` : 'Supports MP4, MOV, and WebM'}
              </span>
              <input
                type="file"
                accept=".mp4,.mov,.webm,video/mp4,video/quicktime,video/webm"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setFile(f);
                  if (f && !title) setTitle(f.name.replace(/\.[^.]+$/, ''));
                }}
              />
            </label>
          </div>
        ) : (
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-ink-muted">Video URL</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="input-field"
              />
              <button type="button" onClick={handleValidateUrl} className="btn-secondary whitespace-nowrap">
                Validate
              </button>
            </div>
            {urlResult && urlResult.valid && (
              <div className="flex gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs">
                {urlResult.thumbnail_url && (
                  <img src={urlResult.thumbnail_url} alt="preview" className="h-14 w-24 rounded-lg object-cover shrink-0" />
                )}
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" /> {urlResult.platform_label} URL validated
                  </div>
                  {urlResult.title && <div className="text-ink font-medium">{urlResult.title}</div>}
                  <div className="text-ink-muted">{urlResult.authorization_note}</div>
                </div>
              </div>
            )}
            {urlResult && !urlResult.valid && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                {urlResult.error}
              </div>
            )}
          </div>
        )}

        <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
          {submitting ? 'Creating project...' : 'Create Project & Start Workflow'}
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
