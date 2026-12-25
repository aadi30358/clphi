import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Captions,
  Check,
  ChevronDown,
  Clapperboard,
  Cpu,
  Film,
  Layers,
  Link2,
  Mic2,
  Moon,
  Play,
  Scissors,
  Share2,
  Sparkles,
  Sun,
  Upload,
  Users,
  Wand2,
  Zap,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useTheme } from '../lib/theme';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { apiFetch } from '../lib/api';

const PLATFORMS = [
  'YouTube', 'YouTube Live', 'Twitch', 'Kick', 'Instagram',
  'TikTok', 'Facebook', 'X', 'Pinterest', 'Google Drive',
];

const CAPTION_PRESETS = [
  { name: 'Karaoke', preview: 'One long video', accent: 'text-cyan-400', bg: 'bg-zinc-900' },
  { name: 'Gradient', preview: 'Endless clips', accent: 'bg-gradient-to-r from-pink-400 to-indigo-400 bg-clip-text text-transparent', bg: 'bg-zinc-950' },
  { name: 'Hype', preview: 'WATCH THIS NOW', accent: 'text-yellow-400 font-black tracking-wide', bg: 'bg-zinc-900' },
  { name: 'Neon', preview: 'Viral hook ready', accent: 'text-sky-400 drop-shadow-[0_0_10px_rgba(56,189,248,0.8)]', bg: 'bg-zinc-950' },
  { name: 'Billboard', preview: 'BIG INSIGHT', accent: 'text-zinc-950 bg-yellow-400 px-2 py-0.5 rounded', bg: 'bg-zinc-900' },
  { name: 'Punch', preview: 'STOP SCROLLING', accent: 'text-orange-400 font-black', bg: 'bg-zinc-950' },
  { name: 'Editorial', preview: 'The real shift', accent: 'text-amber-200 italic font-serif', bg: 'bg-slate-900' },
  { name: 'Highlight', preview: 'Key takeaway', accent: 'text-emerald-400', bg: 'bg-zinc-900' },
  { name: 'Bubble', preview: 'Fresh story', accent: 'text-indigo-600 bg-white px-2.5 py-0.5 rounded-full', bg: 'bg-zinc-800' },
  { name: 'Thunder', preview: 'GAME CHANGER', accent: 'text-emerald-300 font-extrabold uppercase', bg: 'bg-zinc-950' },
  { name: 'Cinematic', preview: 'A new chapter', accent: 'text-slate-100 tracking-widest uppercase text-xs', bg: 'bg-black' },
  { name: 'Newsroom', preview: 'BREAKING CLIP', accent: 'text-red-400 font-bold tracking-wider', bg: 'bg-slate-950' },
];

const FAQS = [
  {
    q: 'How does CutPulse turn long videos into short clips?',
    a: 'Upload an authorized MP4, MOV, or WebM video or validate a supported URL. The backend extracts audio with FFmpeg, transcribes with faster-whisper, detects scenes with PySceneDetect, analyzes highlights via Gemini, and renders vertical 9:16 clips with captions.',
  },
  {
    q: 'Does CutPulse work with external platform URLs?',
    a: 'CutPulse validates URLs and fetches official public metadata (such as YouTube oEmbed). We never bypass platform protections — for restricted videos, upload a video file you own or are authorized to edit.',
  },
  {
    q: 'Which languages are supported for transcription?',
    a: 'Our Whisper transcription pipeline supports multilingual speech-to-text including English, Hindi, Telugu, and dozens of additional languages with editable word-level timestamps and SRT/VTT/TXT export.',
  },
  {
    q: 'How are credits billed?',
    a: 'New accounts receive starter credits to test workflows. Each processing pipeline run reserves credits transparently, and additional packs or subscriptions are verified via Razorpay or Stripe webhooks.',
  },
  {
    q: 'Can I customize captions and brand identity?',
    a: 'Yes. Choose from 17 animated caption presets, adjust font, colors, shadows, position, and timing, and save reusable Brand Kits with your logo, colors, and intro/outro presets.',
  },
];

export default function LandingPage() {
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [urlInput, setUrlInput] = useState('');
  const [validating, setValidating] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [plans, setPlans] = useState<any[]>([]);
  const [billing, setBilling] = useState<'monthly' | 'annual'>('monthly');

  useEffect(() => {
    apiFetch<{ plans: any[] }>('/api/pricing')
      .then((d) => {
        if (d && Array.isArray(d.plans)) setPlans(d.plans);
      })
      .catch(() => {});
  }, []);

  const handleStartWithUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = urlInput.trim();
    if (!cleaned) {
      navigate(user ? '/dashboard/create' : '/register');
      return;
    }
    setValidating(true);
    try {
      const res = await apiFetch('/api/videos/validate-url', {
        method: 'POST',
        body: JSON.stringify({ url: cleaned }),
      });
      if (!res.valid) {
        toast(res.error || 'Please enter a supported video URL.', 'error');
        return;
      }
      if (user) {
        navigate(`/dashboard/create?url=${encodeURIComponent(cleaned)}`);
      } else {
        sessionStorage.setItem('cutpulse_pending_url', cleaned);
        toast(`Detected ${res.platform_label} link. Sign in to start processing.`, 'info');
        navigate('/register');
      }
    } catch (err: any) {
      toast(err.message || 'Could not validate URL right now.', 'error');
    } finally {
      setValidating(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface text-ink">
      {/* 1. Navigation bar */}
      <header className="sticky top-0 z-50 border-b border-line/80 bg-surface/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/"><BrandLogo /></Link>
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-ink-muted">
            <a href="#features" className="hover:text-ink transition">Features</a>
            <a href="#how-it-works" className="hover:text-ink transition">How it works</a>
            <a href="#captions" className="hover:text-ink transition">Captions</a>
            <a href="#pricing" className="hover:text-ink transition">Pricing</a>
            <a href="#faq" className="hover:text-ink transition">FAQ</a>
          </nav>
          <div className="flex items-center gap-2.5">
            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="rounded-xl border border-line p-2 text-ink-muted hover:bg-surface-muted hover:text-ink transition"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {user ? (
              <Link to="/dashboard" className="btn-primary">
                Open Dashboard <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="hidden sm:inline-flex btn-secondary">Log in</Link>
                <Link to="/register" className="btn-primary">Start Free</Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* 2. Hero + 3. URL Input + 4. Video Upload Button */}
      <section className="relative overflow-hidden pt-16 pb-20 sm:pt-24 sm:pb-28">
        <div className="pointer-events-none absolute inset-0 -z-10">
          <div className="animate-pulse-glow absolute left-1/2 top-0 h-[480px] w-[860px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-brand-600/25 via-cyan-500/15 to-transparent blur-3xl" />
        </div>
        <div className="mx-auto max-w-5xl px-4 text-center sm:px-6">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="inline-flex items-center gap-2 rounded-full border border-brand-500/30 bg-brand-500/10 px-4 py-1.5 text-xs font-semibold text-brand-400"
          >
            <Sparkles className="h-3.5 w-3.5" />
            AI Video Clipping, Captions & Repurposing Suite
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.05 }}
            className="mt-6 font-display text-4xl font-extrabold tracking-tight sm:text-6xl lg:text-7xl leading-[1.08]"
          >
            One Long Video.{' '}
            <span className="bg-gradient-to-r from-brand-400 via-indigo-400 to-cyan-400 bg-clip-text text-transparent">
              Endless Viral Clips.
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="mx-auto mt-6 max-w-2xl text-base sm:text-lg text-ink-muted leading-relaxed"
          >
            Turn podcasts, livestreams and long videos into engaging short-form content using AI.
          </motion.p>

          {/* URL input bar */}
          <motion.form
            onSubmit={handleStartWithUrl}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.15 }}
            className="mx-auto mt-9 flex max-w-2xl flex-col gap-3 rounded-2xl border border-line bg-surface-elevated p-2 shadow-2xl shadow-brand-500/10 sm:flex-row sm:items-center"
          >
            <div className="flex flex-1 items-center gap-2.5 px-3">
              <Link2 className="h-5 w-5 text-ink-subtle shrink-0" />
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="Paste a YouTube, Twitch, Kick, or Drive link..."
                className="w-full bg-transparent py-2.5 text-sm text-ink placeholder:text-ink-subtle focus:outline-none"
              />
            </div>
            <button type="submit" disabled={validating} className="btn-primary whitespace-nowrap py-3 px-6">
              {validating ? 'Validating...' : 'Start Creating Clips'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </motion.form>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <Link to={user ? '/dashboard/create' : '/register'} className="btn-secondary">
              <Upload className="h-4 w-4 text-brand-400" />
              Upload Video (MP4, MOV, WebM)
            </Link>
            <a href="#features" className="btn-secondary border-transparent bg-transparent hover:bg-surface-muted">
              Explore Features
            </a>
          </div>

          <p className="mt-4 text-xs text-ink-subtle">
            Free starter credits • Authorized uploads & official API metadata • No credit card required
          </p>
        </div>
      </section>

      {/* 8. Supported Platforms */}
      <section className="border-y border-line bg-surface-elevated/50 py-8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <p className="text-center text-xs font-semibold uppercase tracking-widest text-ink-subtle">
            Built for creators across every platform
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
            {PLATFORMS.map((p) => (
              <span key={p} className="text-sm font-semibold text-ink-muted hover:text-ink transition">
                {p}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* 5 & 6. AI Clipping Intro & Product Features */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-semibold uppercase tracking-widest text-brand-400">Complete Studio</span>
          <h2 className="mt-3 font-display text-3xl font-bold sm:text-4xl">
            Everything you need to repurpose long-form video
          </h2>
          <p className="mt-3 text-ink-muted">
            A real end-to-end backend pipeline combining FFmpeg, faster-whisper, PySceneDetect, OpenCV, and Gemini AI.
          </p>
        </div>

        <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { icon: Scissors, title: 'AI Highlight Detection', desc: 'Identifies hooks, jokes, debates, and emotional peaks with real timestamps and scores via Gemini.' },
            { icon: Captions, title: '17 Animated Caption Styles', desc: 'Karaoke, Hype, Neon, Billboard, Editorial, Handwritten and more with word-level timing.' },
            { icon: Users, title: 'Smart Speaker Tracking', desc: 'Keeps the active speaker centered in 9:16 vertical frames with split-screen support.' },
            { icon: Clapperboard, title: 'Browser Video Editor', desc: 'Trim, split, resize, rotate, blur backgrounds, overlay logos, and export with FFmpeg.' },
            { icon: Mic2, title: 'Multilingual Transcription', desc: 'Accurate English, Hindi, Telugu & global transcripts downloadable as TXT, SRT, and VTT.' },
            { icon: Share2, title: 'Social Scheduling', desc: 'Connect official OAuth accounts for YouTube, TikTok, Instagram, Facebook, Threads & X.' },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="glass-card rounded-2xl p-6 transition hover:border-brand-500/40">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-500/15 text-brand-400">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-sm text-ink-muted leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 7. Example Generated Clips showcase */}
      <section className="border-y border-line bg-surface-elevated/40 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="text-xs font-semibold uppercase tracking-widest text-cyan-400">Output Preview</span>
              <h2 className="mt-2 font-display text-3xl font-bold">Formatted for every short-form feed</h2>
            </div>
            <span className="text-xs text-ink-subtle">Illustrative layout preview • Real clips generated from your uploads</span>
          </div>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { title: 'Why distribution beats product early', tag: 'Insight', len: '0:42', ratio: '9:16', color: 'from-violet-600/30 to-indigo-950' },
              { title: 'The exact pricing mistake founders make', tag: 'Hook', len: '0:36', ratio: '9:16', color: 'from-cyan-600/30 to-slate-950' },
              { title: 'Live Q&A reaction to launch day', tag: 'Excitement', len: '0:54', ratio: '9:16', color: 'from-emerald-600/30 to-zinc-950' },
              { title: 'Two-speaker debate split screen', tag: 'Debate', len: '0:48', ratio: '9:16', color: 'from-amber-600/30 to-neutral-950' },
            ].map((item) => (
              <div key={item.title} className="group overflow-hidden rounded-2xl border border-line bg-surface-elevated">
                <div className={`relative aspect-[9/13] bg-gradient-to-br ${item.color} p-4 flex flex-col justify-between`}>
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-black/50 px-2.5 py-1 text-[11px] font-semibold text-white">{item.tag}</span>
                    <span className="rounded-full bg-black/50 px-2 py-1 text-[11px] text-white/80">{item.len}</span>
                  </div>
                  <div className="space-y-3">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white/15 backdrop-blur-md text-white">
                      <Play className="h-5 w-5 fill-white ml-0.5" />
                    </div>
                    <p className="text-center text-sm font-extrabold uppercase tracking-tight text-white drop-shadow">
                      {item.title}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between px-4 py-3 text-xs text-ink-muted">
                  <span>Format {item.ratio}</span>
                  <span className="text-brand-400 font-medium">Caption Ready</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 9. How it works */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-xs font-semibold uppercase tracking-widest text-brand-400">Workflow</span>
          <h2 className="mt-2 font-display text-3xl font-bold sm:text-4xl">From raw recording to published shorts</h2>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-4">
          {[
            { step: '01', icon: Upload, title: 'Upload or validate URL', desc: 'Bring MP4, MOV, or WebM files up to 500MB, or validate supported platform links.' },
            { step: '02', icon: Cpu, title: 'Transcribe & analyze', desc: 'FFmpeg extracts audio, Whisper generates timestamps, and PySceneDetect maps scenes.' },
            { step: '03', icon: Wand2, title: 'Edit & style captions', desc: 'Pick AI highlights, apply animated captions, reframe speakers, and add brand kits.' },
            { step: '04', icon: Zap, title: 'Export or schedule', desc: 'Render crisp 9:16, 1:1, or 16:9 clips and queue them across connected socials.' },
          ].map(({ step, icon: Icon, title, desc }) => (
            <div key={step} className="relative rounded-2xl border border-line bg-surface-elevated p-6">
              <span className="font-display text-3xl font-extrabold text-brand-500/25">{step}</span>
              <Icon className="mt-3 h-5 w-5 text-brand-400" />
              <h3 className="mt-3 font-semibold">{title}</h3>
              <p className="mt-1.5 text-sm text-ink-muted">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 10. Caption style showcase */}
      <section id="captions" className="border-y border-line bg-surface-elevated/40 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="text-xs font-semibold uppercase tracking-widest text-brand-400">Caption Studio</span>
            <h2 className="mt-2 font-display text-3xl font-bold sm:text-4xl">17 animated caption styles built in</h2>
            <p className="mt-2 text-ink-muted">Customize font, weight, highlight color, outline, shadow, position, and words per line.</p>
          </div>
          <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {CAPTION_PRESETS.map((preset) => (
              <div key={preset.name} className={`rounded-2xl border border-line ${preset.bg} p-5 flex flex-col justify-between min-h-[120px]`}>
                <span className="text-[11px] font-medium text-zinc-400">{preset.name}</span>
                <span className={`text-lg font-bold ${preset.accent}`}>{preset.preview}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 11 & 12. Speaker tracking & Video editor showcase */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="glass-card rounded-3xl p-8">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
              <Users className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-display text-2xl font-bold">Smart Speaker Tracking & Reframe</h3>
            <p className="mt-2 text-sm text-ink-muted leading-relaxed">
              Automatically frame the active speaker in vertical video using OpenCV face detection, switch between
              two-person split-screen layouts, or fine-tune manually with the crop editor.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-line bg-surface p-4 text-center">
                <div className="mx-auto aspect-[9/16] w-20 rounded-lg border-2 border-cyan-400/70 bg-cyan-500/10 flex items-center justify-center text-[10px] font-bold text-cyan-400">
                  9:16 Track
                </div>
                <p className="mt-2 text-xs text-ink-muted">Single Speaker</p>
              </div>
              <div className="rounded-xl border border-line bg-surface p-4 text-center">
                <div className="mx-auto aspect-[9/16] w-20 rounded-lg border-2 border-brand-400/70 bg-brand-500/10 flex flex-col gap-1 p-1">
                  <div className="flex-1 rounded bg-brand-500/30" />
                  <div className="flex-1 rounded bg-cyan-500/30" />
                </div>
                <p className="mt-2 text-xs text-ink-muted">Split Screen</p>
              </div>
            </div>
          </div>

          <div className="glass-card rounded-3xl p-8">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500/15 text-brand-400">
              <Layers className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-display text-2xl font-bold">Full Editing Workspace</h3>
            <p className="mt-2 text-sm text-ink-muted leading-relaxed">
              Trim, split, merge, rotate, adjust playback speed and volume, add music tracks, logos, text overlays,
              and blurred backgrounds — then save edit versions and export with FFmpeg.
            </p>
            <div className="mt-6 space-y-2.5">
              <div className="flex items-center justify-between rounded-xl border border-line bg-surface px-4 py-2.5 text-xs">
                <span className="flex items-center gap-2"><Film className="h-4 w-4 text-brand-400" /> Video Track</span>
                <span className="h-2 w-40 rounded-full bg-brand-500/40" />
              </div>
              <div className="flex items-center justify-between rounded-xl border border-line bg-surface px-4 py-2.5 text-xs">
                <span className="flex items-center gap-2"><Captions className="h-4 w-4 text-cyan-400" /> Caption Layer</span>
                <span className="h-2 w-36 rounded-full bg-cyan-500/40" />
              </div>
              <div className="flex items-center justify-between rounded-xl border border-line bg-surface px-4 py-2.5 text-xs">
                <span className="flex items-center gap-2"><Mic2 className="h-4 w-4 text-emerald-400" /> Audio & Music</span>
                <span className="h-2 w-44 rounded-full bg-emerald-500/40" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 13. Testimonials */}
      <section className="border-y border-line bg-surface-elevated/40 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-center font-display text-3xl font-bold">Built for modern content teams</h2>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              { quote: 'Having transcription, captions, and FFmpeg exports in one workspace cut our podcast clipping turnaround in half.', author: 'Ananya Rao', role: 'Podcast Producer' },
              { quote: 'The multilingual Whisper support for English, Hindi, and Telugu makes CutPulse a huge win for regional creators.', author: 'Karthik Reddy', role: 'YouTube Creator' },
              { quote: 'Clean architecture, honest job states, and real brand kit presets. It feels like a tool built for daily production.', author: 'Daniel Kim', role: 'Head of Social' },
            ].map((t) => (
              <div key={t.author} className="rounded-2xl border border-line bg-surface-elevated p-6">
                <p className="text-sm text-ink-muted leading-relaxed">“{t.quote}”</p>
                <div className="mt-5">
                  <div className="text-sm font-semibold">{t.author}</div>
                  <div className="text-xs text-ink-subtle">{t.role}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 14. Pricing */}
      <section id="pricing" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-xs font-semibold uppercase tracking-widest text-brand-400">Pricing</span>
          <h2 className="mt-2 font-display text-3xl font-bold sm:text-4xl">Flexible plans with transparent credits</h2>
          <div className="mt-6 inline-flex items-center rounded-xl border border-line bg-surface-elevated p-1">
            <button
              onClick={() => setBilling('monthly')}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition ${billing === 'monthly' ? 'bg-brand-500 text-white' : 'text-ink-muted'}`}
            >
              Monthly
            </button>
            <button
              onClick={() => setBilling('annual')}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition ${billing === 'annual' ? 'bg-brand-500 text-white' : 'text-ink-muted'}`}
            >
              Annual (Save 20%)
            </button>
          </div>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {(Array.isArray(plans) ? plans : []).map((plan) => {
            const usd = billing === 'annual' ? plan.annual_price_usd : plan.monthly_price_usd;
            const inr = billing === 'annual' ? plan.annual_price_inr : plan.monthly_price_inr;
            return (
              <div
                key={plan.id}
                className={`flex flex-col rounded-2xl border p-7 ${plan.is_popular ? 'border-brand-500 bg-brand-500/5 shadow-xl shadow-brand-500/10' : 'border-line bg-surface-elevated'}`}
              >
                {plan.is_popular && (
                  <span className="mb-3 w-fit rounded-full bg-brand-500 px-3 py-0.5 text-xs font-semibold text-white">Most Popular</span>
                )}
                <h3 className="font-display text-xl font-bold">{plan.name}</h3>
                <p className="mt-1 text-sm text-ink-muted">{plan.description}</p>
                <div className="mt-5">
                  <span className="font-display text-4xl font-extrabold">${usd}</span>
                  <span className="text-sm text-ink-muted"> / mo</span>
                  {inr > 0 && <div className="text-xs text-ink-subtle mt-1">₹{inr} / mo (Razorpay)</div>}
                </div>
                <ul className="mt-6 space-y-2.5 flex-1">
                  {(plan.features || []).map((f: string) => (
                    <li key={f} className="flex items-start gap-2 text-sm text-ink-muted">
                      <Check className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                      {f}
                    </li>
                  ))}
                </ul>
                <Link
                  to={user ? '/dashboard/billing' : '/register'}
                  className={`mt-7 w-full ${plan.is_popular ? 'btn-primary' : 'btn-secondary'}`}
                >
                  {usd === 0 ? 'Get Started Free' : 'Choose Plan'}
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* 15. FAQ */}
      <section id="faq" className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h2 className="text-center font-display text-3xl font-bold">Frequently asked questions</h2>
        <div className="mt-8 space-y-3">
          {FAQS.map((item, idx) => (
            <div key={item.q} className="rounded-2xl border border-line bg-surface-elevated overflow-hidden">
              <button
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-semibold"
              >
                {item.q}
                <ChevronDown className={`h-4 w-4 text-ink-subtle transition ${openFaq === idx ? 'rotate-180' : ''}`} />
              </button>
              {openFaq === idx && (
                <div className="border-t border-line px-5 py-4 text-sm text-ink-muted leading-relaxed">
                  {item.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 16. Footer */}
      <footer className="border-t border-line bg-surface-elevated py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <BrandLogo />
              <p className="mt-3 text-xs text-ink-muted leading-relaxed">
                Original AI-powered video clipping, captioning, editing, and social publishing platform.
              </p>
            </div>
            <div>
              <h4 className="text-sm font-semibold">Product</h4>
              <ul className="mt-3 space-y-2 text-xs text-ink-muted">
                <li><a href="#features" className="hover:text-ink">Features</a></li>
                <li><a href="#captions" className="hover:text-ink">Caption Styles</a></li>
                <li><a href="#pricing" className="hover:text-ink">Pricing</a></li>
                <li><Link to="/dashboard" className="hover:text-ink">Dashboard</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="text-sm font-semibold">Workspace</h4>
              <ul className="mt-3 space-y-2 text-xs text-ink-muted">
                <li><Link to="/dashboard/create" className="hover:text-ink">Create Clips</Link></li>
                <li><Link to="/dashboard/editor" className="hover:text-ink">Video Editor</Link></li>
                <li><Link to="/dashboard/transcription" className="hover:text-ink">Transcription</Link></li>
                <li><Link to="/dashboard/social" className="hover:text-ink">Social Accounts</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="text-sm font-semibold">Account</h4>
              <ul className="mt-3 space-y-2 text-xs text-ink-muted">
                <li><Link to="/login" className="hover:text-ink">Sign in</Link></li>
                <li><Link to="/register" className="hover:text-ink">Create account</Link></li>
                <li><Link to="/forgot-password" className="hover:text-ink">Reset password</Link></li>
                <li><Link to="/dashboard/help" className="hover:text-ink">Help Center</Link></li>
              </ul>
            </div>
          </div>
          <div className="mt-10 border-t border-line pt-6 text-center text-xs text-ink-subtle">
            © {new Date().getFullYear()} CutPulse. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
