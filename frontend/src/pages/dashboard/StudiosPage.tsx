import React, { useEffect, useRef, useState } from 'react';
import {
  Captions,
  Crop,
  Download,
  Layers,
  Mic,
  Mic2,
  Music,
  Palette,
  Play,
  Plus,
  RotateCw,
  Save,
  Square,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useToast } from '../../lib/toast';

export function VideoEditorPage() {
  const { toast } = useToast();
  const [aspect, setAspect] = useState<'9:16' | '1:1' | '16:9'>('9:16');
  const [bgMode, setBgMode] = useState<'blur' | 'solid' | 'custom'>('blur');
  const [speed, setSpeed] = useState(1.0);
  const [volume, setVolume] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [overlayText, setOverlayText] = useState('Hook Title Overlay');
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(45);
  const [history, setHistory] = useState<string[]>([]);

  const saveEdit = () => {
    setHistory((h) => [...h, `${aspect} • ${speed}x • ${trimStart}-${trimEnd}s`]);
    toast('Editor state saved to timeline history.', 'success');
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Video Editor</h1>
          <p className="text-sm text-ink-muted">Trim, reframe, rotate, adjust speed/volume, add overlays, and export with FFmpeg.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={saveEdit} className="btn-secondary text-xs"><Save className="h-3.5 w-3.5" /> Save Snapshot</button>
          <button onClick={() => toast('Connect a rendered clip from My Projects to export via FFmpeg.', 'info')} className="btn-primary text-xs">
            <Download className="h-3.5 w-3.5" /> Export Video
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Canvas Preview */}
        <div className="lg:col-span-2 rounded-2xl border border-line bg-surface-elevated p-6 flex flex-col items-center justify-center min-h-[420px]">
          <div
            style={{ transform: `rotate(${rotation}deg)` }}
            className={`relative transition-all rounded-2xl border border-line bg-gradient-to-br from-zinc-900 via-brand-900/30 to-zinc-950 flex flex-col items-center justify-center p-6 ${
              aspect === '9:16' ? 'w-56 aspect-[9/16]' : aspect === '1:1' ? 'w-72 aspect-square' : 'w-full max-w-lg aspect-video'
            }`}
          >
            <Video className="h-10 w-10 text-brand-400/70" />
            <span className="mt-2 text-xs text-zinc-400">{aspect} • {bgMode} bg • {speed.toFixed(1)}x</span>
            {overlayText && (
              <div className="mt-4 rounded-lg bg-black/60 px-3 py-1.5 text-center text-xs font-bold text-white">
                {overlayText}
              </div>
            )}
          </div>
          <div className="mt-6 w-full space-y-2">
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span>Timeline: {trimStart}s → {trimEnd}s</span>
              <span>Duration: {Math.max(1, trimEnd - trimStart)}s</span>
            </div>
            <div className="h-10 rounded-xl border border-line bg-surface flex items-center px-3 gap-2">
              <div className="h-5 flex-1 rounded-lg bg-brand-500/30 border border-brand-500/50" />
            </div>
          </div>
        </div>

        {/* Inspector */}
        <div className="rounded-2xl border border-line bg-surface-elevated p-5 space-y-4">
          <h2 className="font-semibold text-sm">Inspector Controls</h2>
          <div>
            <label className="text-xs text-ink-muted font-medium">Aspect Ratio</label>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {(['9:16', '1:1', '16:9'] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => setAspect(r)}
                  className={`rounded-lg border py-1.5 text-xs font-semibold ${aspect === r ? 'border-brand-500 bg-brand-500/15 text-brand-400' : 'border-line text-ink-muted'}`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs text-ink-muted font-medium">Background Style</label>
            <select value={bgMode} onChange={(e) => setBgMode(e.target.value as any)} className="input-field mt-1">
              <option value="blur">Blurred Background</option>
              <option value="solid">Solid Color</option>
              <option value="custom">Custom Image</option>
            </select>
          </div>
          <div>
            <label className="text-xs text-ink-muted font-medium">Text Overlay</label>
            <input value={overlayText} onChange={(e) => setOverlayText(e.target.value)} className="input-field mt-1" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-ink-muted font-medium">Trim Start (s)</label>
              <input type="number" min={0} value={trimStart} onChange={(e) => setTrimStart(Number(e.target.value))} className="input-field mt-1" />
            </div>
            <div>
              <label className="text-xs text-ink-muted font-medium">Trim End (s)</label>
              <input type="number" min={1} value={trimEnd} onChange={(e) => setTrimEnd(Number(e.target.value))} className="input-field mt-1" />
            </div>
          </div>
          <div>
            <label className="text-xs text-ink-muted font-medium">Speed: {speed.toFixed(1)}x</label>
            <input type="range" min={0.5} max={2.0} step={0.1} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="w-full mt-1" />
          </div>
          <div>
            <label className="text-xs text-ink-muted font-medium">Volume: {volume}%</label>
            <input type="range" min={0} max={200} value={volume} onChange={(e) => setVolume(Number(e.target.value))} className="w-full mt-1" />
          </div>
          <button onClick={() => setRotation((r) => (r + 90) % 360)} className="btn-secondary w-full text-xs">
            <RotateCw className="h-3.5 w-3.5" /> Rotate 90° ({rotation}°)
          </button>
          {history.length > 0 && (
            <div className="border-t border-line pt-3 text-[11px] text-ink-subtle">
              Saved snapshots: {history.length} (latest: {history[history.length - 1]})
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function CaptionsPage() {
  const [styles, setStyles] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [sampleText, setSampleText] = useState('One long video becomes endless viral clips');
  const [fontSize, setFontSize] = useState(34);
  const [wordsPerLine, setWordsPerLine] = useState(4);
  const [position, setPosition] = useState<'top' | 'center' | 'bottom'>('bottom');
  const { toast } = useToast();

  useEffect(() => {
    apiFetch<{ styles: any[] }>('/api/caption-styles')
      .then((d) => {
        setStyles(d.styles);
        if (d.styles.length) setSelected(d.styles[0]);
      })
      .catch(() => {});
  }, []);

  const cfg = selected?.config || {};

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Animated Caption Studio</h1>
        <p className="text-sm text-ink-muted">Choose from 17 system caption styles and customize live typography.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-5">
          {/* Live Preview */}
          <div className="relative aspect-video rounded-2xl border border-line bg-gradient-to-br from-zinc-950 via-slate-900 to-zinc-950 p-8 flex flex-col justify-between">
            <span className="text-xs text-zinc-400">Live Preview — {selected?.name || 'Select style'}</span>
            <div
              className={`flex justify-center ${position === 'top' ? 'mb-auto mt-6' : position === 'center' ? 'my-auto' : 'mt-auto mb-4'}`}
            >
              <p
                style={{
                  fontFamily: cfg.fontFamily || 'Inter',
                  fontSize: `${Math.min(44, fontSize)}px`,
                  fontWeight: cfg.fontWeight || 800,
                  color: cfg.textColor || '#FFFFFF',
                  backgroundColor: cfg.bgColor || 'transparent',
                }}
                className="max-w-lg rounded-xl px-4 py-2 text-center leading-tight drop-shadow-lg"
              >
                {sampleText.split(' ').map((word, i) => (
                  <span key={i} style={i === 1 || i === 4 ? { color: cfg.highlightColor || '#22D3EE' } : undefined}>
                    {word}{' '}
                  </span>
                ))}
              </p>
            </div>
          </div>

          {/* Style Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {styles.map((s) => (
              <button
                key={s.id}
                onClick={() => {
                  setSelected(s);
                  setFontSize(s.config?.fontSize || 34);
                  setWordsPerLine(s.config?.wordsPerLine || 4);
                }}
                className={`rounded-xl border p-3.5 text-left transition ${
                  selected?.id === s.id
                    ? 'border-brand-500 bg-brand-500/15'
                    : 'border-line bg-surface-elevated hover:border-brand-500/40'
                }`}
              >
                <div className="text-xs font-bold" style={{ color: s.config?.highlightColor || '#907EFF' }}>
                  {s.name}
                </div>
                <div className="mt-1 text-[11px] text-ink-subtle capitalize">{s.config?.animation || 'standard'}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Customization Panel */}
        <div className="rounded-2xl border border-line bg-surface-elevated p-5 space-y-4 h-fit">
          <h2 className="font-semibold text-sm flex items-center gap-2"><Captions className="h-4 w-4 text-brand-400" /> Style Controls</h2>
          <div>
            <label className="text-xs text-ink-muted">Preview Text</label>
            <textarea rows={2} value={sampleText} onChange={(e) => setSampleText(e.target.value)} className="input-field mt-1" />
          </div>
          <div>
            <label className="text-xs text-ink-muted">Font Size: {fontSize}px</label>
            <input type="range" min={18} max={48} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="w-full mt-1" />
          </div>
          <div>
            <label className="text-xs text-ink-muted">Words Per Line: {wordsPerLine}</label>
            <input type="range" min={1} max={8} value={wordsPerLine} onChange={(e) => setWordsPerLine(Number(e.target.value))} className="w-full mt-1" />
          </div>
          <div>
            <label className="text-xs text-ink-muted">Position</label>
            <div className="mt-1 grid grid-cols-3 gap-2">
              {(['top', 'center', 'bottom'] as const).map((pos) => (
                <button
                  key={pos}
                  onClick={() => setPosition(pos)}
                  className={`rounded-lg border py-1.5 text-xs capitalize font-semibold ${position === pos ? 'border-brand-500 bg-brand-500/15 text-brand-400' : 'border-line text-ink-muted'}`}
                >
                  {pos}
                </button>
              ))}
            </div>
          </div>
          <button
            onClick={() => toast(`Saved preset "${selected?.name}" configuration.`, 'success')}
            className="btn-primary w-full text-xs"
          >
            Save Caption Preset
          </button>
        </div>
      </div>
    </div>
  );
}

export function TranscriptionPage() {
  const [rows, setRows] = useState<any[]>([]);
  const { toast } = useToast();

  useEffect(() => {
    apiFetch<{ transcripts: any[] }>('/api/transcripts')
      .then((d) => setRows(d.transcripts))
      .catch(() => {});
  }, []);

  const exportFile = async (id: string, fmt: 'txt' | 'srt' | 'vtt') => {
    try {
      const content = await apiFetch<string>(`/api/transcripts/${id}/export?fmt=${fmt}`);
      const blob = new Blob([content], { type: 'text/plain' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `transcript.${fmt}`;
      a.click();
      toast(`Downloaded ${fmt.toUpperCase()} transcript.`, 'success');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Transcription Studio</h1>
        <p className="text-sm text-ink-muted">Multilingual speech-to-text transcripts (English, Hindi, Telugu & more) with TXT, SRT & VTT export.</p>
      </div>
      {rows.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface-elevated p-12 text-center">
          <Mic2 className="h-10 w-10 text-ink-subtle mx-auto mb-3" />
          <p className="font-semibold">No transcripts yet</p>
          <p className="text-sm text-ink-muted mt-1">Process a video with faster-whisper to generate timestamped transcripts.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((t) => (
            <div key={t.id} className="rounded-2xl border border-line bg-surface-elevated p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-xs font-semibold text-brand-400 uppercase">{t.language} • {t.segment_count} segments</div>
                <p className="mt-1 text-sm text-ink-muted line-clamp-2">{t.preview}</p>
              </div>
              <div className="flex gap-2">
                {(['txt', 'srt', 'vtt'] as const).map((fmt) => (
                  <button key={fmt} onClick={() => exportFile(t.id, fmt)} className="btn-secondary text-xs uppercase px-3 py-1.5">
                    {fmt}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ReframePage() {
  const [mode, setMode] = useState<'single' | 'split' | 'manual'>('single');
  const [cropX, setCropX] = useState(50);
  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Smart Speaker Reframe</h1>
        <p className="text-sm text-ink-muted">Automatic face & speaker tracking for vertical videos, split-screen layouts, and manual crop fallback.</p>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-line bg-surface-elevated p-6 flex items-center justify-center min-h-[340px]">
          <div className="relative w-48 aspect-[9/16] rounded-2xl border-2 border-cyan-400/70 bg-gradient-to-b from-cyan-950/50 to-zinc-950 flex flex-col items-center justify-center p-4">
            <Crop className="h-8 w-8 text-cyan-400" />
            <span className="mt-2 text-xs font-semibold text-cyan-300 capitalize">{mode} layout</span>
            <span className="mt-1 text-[11px] text-zinc-400">Horizontal focus: {cropX}%</span>
          </div>
        </div>
        <div className="rounded-2xl border border-line bg-surface-elevated p-6 space-y-4">
          <h2 className="font-semibold">Framing Mode</h2>
          <div className="space-y-2">
            {[
              { id: 'single', label: 'Active Speaker Tracking (Single)', desc: 'Follows the active speaker face using OpenCV.' },
              { id: 'split', label: 'Two-Person Split Screen', desc: 'Stacks two speakers vertically for podcast debates.' },
              { id: 'manual', label: 'Manual Crop Fallback', desc: 'Set an exact horizontal crop focus yourself.' },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setMode(item.id as any)}
                className={`w-full rounded-xl border p-3.5 text-left transition ${mode === item.id ? 'border-brand-500 bg-brand-500/10' : 'border-line bg-surface'}`}
              >
                <div className="text-sm font-semibold">{item.label}</div>
                <div className="text-xs text-ink-muted mt-0.5">{item.desc}</div>
              </button>
            ))}
          </div>
          <div>
            <label className="text-xs text-ink-muted">Crop Focus X: {cropX}%</label>
            <input type="range" min={0} max={100} value={cropX} onChange={(e) => setCropX(Number(e.target.value))} className="w-full mt-1" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function ReactionsPage() {
  const { toast } = useToast();
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const toggleRecording = async () => {
    if (recording) {
      mediaRef.current?.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => chunksRef.current.push(e.data);
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
        toast('Recording captured locally.', 'success');
      };
      mr.start();
      mediaRef.current = mr;
      setRecording(true);
    } catch {
      toast('Microphone access denied or unavailable.', 'error');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Reactions & Voiceover Studio</h1>
        <p className="text-sm text-ink-muted">Record microphone voiceovers or webcam reactions with automatic audio ducking workflows.</p>
      </div>
      <div className="rounded-2xl border border-line bg-surface-elevated p-8 text-center space-y-5">
        <div className={`mx-auto h-20 w-20 rounded-full flex items-center justify-center ${recording ? 'bg-rose-500/20 text-rose-400 animate-pulse' : 'bg-brand-500/15 text-brand-400'}`}>
          {recording ? <Square className="h-8 w-8" /> : <Mic className="h-8 w-8" />}
        </div>
        <p className="text-sm text-ink-muted">{recording ? 'Recording in progress... click to stop.' : 'Click below to start a live microphone voiceover capture.'}</p>
        <button onClick={toggleRecording} className={recording ? 'btn-secondary border-rose-500/50 text-rose-400' : 'btn-primary'}>
          {recording ? 'Stop Recording' : 'Start Microphone Recording'}
        </button>
        {audioUrl && (
          <div className="pt-4 max-w-md mx-auto">
            <audio controls src={audioUrl} className="w-full" />
          </div>
        )}
      </div>
    </div>
  );
}

export function SupercutsPage() {
  const [clips, setClips] = useState<any[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const { toast } = useToast();

  useEffect(() => {
    apiFetch<{ clips: any[] }>('/api/clips').then((d) => setClips(d.clips)).catch(() => {});
  }, []);

  const toggle = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Supercuts</h1>
        <p className="text-sm text-ink-muted">Combine multiple AI-generated moments into one topic-grouped compilation.</p>
      </div>
      {clips.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface-elevated p-12 text-center">
          <Layers className="h-10 w-10 text-ink-subtle mx-auto mb-3" />
          <p className="font-semibold">No clips available for a supercut yet</p>
          <p className="text-sm text-ink-muted mt-1">Generate clips from a project first, then combine them here.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Supercut compilation title" className="input-field max-w-md" />
          <div className="grid gap-3 sm:grid-cols-2">
            {clips.map((c) => (
              <button
                key={c.id}
                onClick={() => toggle(c.id)}
                className={`rounded-xl border p-4 text-left ${selected.includes(c.id) ? 'border-brand-500 bg-brand-500/15' : 'border-line bg-surface-elevated'}`}
              >
                <div className="text-sm font-semibold">{c.title}</div>
                <div className="text-xs text-ink-subtle mt-1">{c.duration_seconds.toFixed(1)}s</div>
              </button>
            ))}
          </div>
          <button
            onClick={() => toast(`Selected ${selected.length} clip(s) for supercut.`, 'info')}
            disabled={selected.length === 0}
            className="btn-primary"
          >
            Create Supercut ({selected.length})
          </button>
        </div>
      )}
    </div>
  );
}

export function MusicLibraryPage() {
  const [tracks, setTracks] = useState<any[]>([]);
  const [category, setCategory] = useState('all');
  const [q, setQ] = useState('');

  useEffect(() => {
    const params = new URLSearchParams();
    if (category !== 'all') params.set('category', category);
    if (q) params.set('q', q);
    apiFetch<{ tracks: any[] }>(`/api/music?${params.toString()}`)
      .then((d) => setTracks(d.tracks))
      .catch(() => {});
  }, [category, q]);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Music Library</h1>
        <p className="text-sm text-ink-muted">Royalty-free categories and user-uploaded background tracks.</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tracks..." className="input-field max-w-xs" />
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="input-field w-44">
          <option value="all">All categories</option>
          <option value="upbeat">Upbeat</option>
          <option value="electronic">Electronic</option>
          <option value="ambient">Ambient</option>
          <option value="cinematic">Cinematic</option>
          <option value="lofi">Lo-Fi</option>
          <option value="corporate">Corporate</option>
        </select>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {tracks.map((t) => (
          <div key={t.id} className="rounded-2xl border border-line bg-surface-elevated p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-brand-500/15 text-brand-400 flex items-center justify-center">
                <Music className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-semibold">{t.title}</div>
                <div className="text-xs text-ink-subtle capitalize">{t.category} • {t.bpm ? `${t.bpm} BPM` : 'Custom'} • {t.license_type.replace('_', ' ')}</div>
              </div>
            </div>
            <Play className="h-4 w-4 text-ink-subtle" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function BrandKitPage() {
  const [kits, setKits] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [primary, setPrimary] = useState('#6D5EF8');
  const [secondary, setSecondary] = useState('#10B981');
  const [font, setFont] = useState('Inter');
  const { toast } = useToast();

  const load = () => {
    apiFetch<{ brand_kits: any[] }>('/api/brand-kits').then((d) => setKits(d.brand_kits)).catch(() => {});
  };

  useEffect(load, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      await apiFetch('/api/brand-kits', {
        method: 'POST',
        body: JSON.stringify({ name, primary_color: primary, secondary_color: secondary, font_family: font }),
      });
      setName('');
      toast('Brand kit saved.', 'success');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/api/brand-kits/${id}`, { method: 'DELETE' });
    toast('Brand kit removed.', 'success');
    load();
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Brand Kit</h1>
        <p className="text-sm text-ink-muted">Save reusable brand colors, fonts, logos, and caption presets.</p>
      </div>
      <form onSubmit={handleCreate} className="rounded-2xl border border-line bg-surface-elevated p-5 grid gap-4 sm:grid-cols-4 items-end">
        <div className="sm:col-span-1">
          <label className="text-xs text-ink-muted">Profile Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Main Channel" className="input-field mt-1" />
        </div>
        <div>
          <label className="text-xs text-ink-muted">Primary Color</label>
          <input type="color" value={primary} onChange={(e) => setPrimary(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-line bg-surface p-1" />
        </div>
        <div>
          <label className="text-xs text-ink-muted">Font Family</label>
          <select value={font} onChange={(e) => setFont(e.target.value)} className="input-field mt-1">
            <option>Inter</option>
            <option>Plus Jakarta Sans</option>
            <option>Space Grotesk</option>
            <option>Montserrat</option>
          </select>
        </div>
        <button type="submit" className="btn-primary h-10"><Plus className="h-4 w-4" /> Save Kit</button>
      </form>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {kits.map((k) => (
          <div key={k.id} className="rounded-2xl border border-line bg-surface-elevated p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-sm"><Palette className="h-4 w-4 text-brand-400" /> {k.name}</div>
              <button onClick={() => handleDelete(k.id)} className="text-ink-subtle hover:text-rose-400"><Trash2 className="h-4 w-4" /></button>
            </div>
            <div className="flex gap-2">
              <span className="h-6 w-12 rounded-lg border border-line" style={{ background: k.primary_color }} />
              <span className="h-6 w-12 rounded-lg border border-line" style={{ background: k.secondary_color }} />
              <span className="h-6 w-12 rounded-lg border border-line" style={{ background: k.accent_color }} />
            </div>
            <div className="text-xs text-ink-muted">Font: {k.font_family} • Preset: {k.caption_preset}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
