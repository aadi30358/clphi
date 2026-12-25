import React, { useEffect, useState } from 'react';
import { CalendarClock, CheckCircle2, CreditCard, HelpCircle, Share2, Trash2 } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useToast } from '../../lib/toast';

export function SocialAccountsPage() {
  const [data, setData] = useState<any>({ platforms: [], accounts: [] });
  const { toast } = useToast();

  useEffect(() => {
    apiFetch('/api/social/platforms').then(setData).catch(() => {});
  }, []);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Social Accounts</h1>
        <p className="text-sm text-ink-muted">Connect official OAuth accounts for direct publishing. We never simulate successful posts.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.platforms.map((p: any) => (
          <div key={p.id} className="rounded-2xl border border-line bg-surface-elevated p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-semibold flex items-center gap-2"><Share2 className="h-4 w-4 text-brand-400" /> {p.name}</span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${p.oauth_configured ? 'bg-emerald-500/15 text-emerald-400' : 'bg-surface-muted text-ink-subtle'}`}>
                  {p.oauth_configured ? 'Ready' : 'Keys Needed'}
                </span>
              </div>
              <p className="mt-2 text-xs text-ink-muted leading-relaxed">{p.note}</p>
            </div>
            <button
              onClick={() => toast(p.oauth_configured ? `Redirecting to ${p.name} OAuth...` : `Configure ${p.name} OAuth credentials in backend/.env to connect.`, p.oauth_configured ? 'info' : 'error')}
              className="btn-secondary w-full text-xs"
            >
              {p.oauth_configured ? `Connect ${p.name}` : 'Configure OAuth'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ScheduledPostsPage() {
  const [posts, setPosts] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [platform, setPlatform] = useState('youtube');
  const [scheduledFor, setScheduledFor] = useState('');
  const { toast } = useToast();

  const load = () => {
    apiFetch<{ posts: any[] }>('/api/social/scheduled-posts').then((d) => setPosts(d.posts)).catch(() => {});
  };
  useEffect(load, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !scheduledFor) return;
    try {
      await apiFetch('/api/social/scheduled-posts', {
        method: 'POST',
        body: JSON.stringify({ title, platform, scheduled_for: new Date(scheduledFor).toISOString() }),
      });
      setTitle('');
      setScheduledFor('');
      toast('Post scheduled in calendar.', 'success');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Scheduled Posts</h1>
        <p className="text-sm text-ink-muted">Plan and queue your short-form clips across platforms.</p>
      </div>
      <form onSubmit={handleCreate} className="rounded-2xl border border-line bg-surface-elevated p-5 grid gap-3 sm:grid-cols-4 items-end">
        <div className="sm:col-span-1">
          <label className="text-xs text-ink-muted">Post Title</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Launch clip #1" className="input-field mt-1" />
        </div>
        <div>
          <label className="text-xs text-ink-muted">Platform</label>
          <select value={platform} onChange={(e) => setPlatform(e.target.value)} className="input-field mt-1">
            <option value="youtube">YouTube Shorts</option>
            <option value="instagram">Instagram Reels</option>
            <option value="tiktok">TikTok</option>
            <option value="x">X</option>
          </select>
        </div>
        <div>
          <label className="text-xs text-ink-muted">Schedule For</label>
          <input type="datetime-local" value={scheduledFor} onChange={(e) => setScheduledFor(e.target.value)} className="input-field mt-1" />
        </div>
        <button type="submit" className="btn-primary h-10">Schedule</button>
      </form>

      <div className="space-y-2.5">
        {posts.length === 0 ? (
          <div className="rounded-2xl border border-line bg-surface-elevated p-10 text-center text-sm text-ink-muted">
            <CalendarClock className="h-8 w-8 mx-auto mb-2 text-ink-subtle" />
            No scheduled posts yet.
          </div>
        ) : (
          posts.map((p) => (
            <div key={p.id} className="rounded-xl border border-line bg-surface-elevated p-4 flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold">{p.title}</div>
                <div className="text-xs text-ink-subtle uppercase">{p.platform} • {new Date(p.scheduled_for).toLocaleString()} • {p.status}</div>
              </div>
              <button
                onClick={async () => {
                  await apiFetch(`/api/social/scheduled-posts/${p.id}`, { method: 'DELETE' });
                  load();
                }}
                className="text-ink-subtle hover:text-rose-400"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function BillingPage() {
  const [billing, setBilling] = useState<any>(null);
  const [plans, setPlans] = useState<any[]>([]);
  const { toast } = useToast();

  useEffect(() => {
    apiFetch('/api/billing/overview').then((d) => { if (d && typeof d === 'object') setBilling(d); }).catch(() => {});
    apiFetch<{ plans: any[] }>('/api/pricing').then((d) => { if (d && Array.isArray(d.plans)) setPlans(d.plans); }).catch(() => {});
  }, []);

  const handleCheckout = async (planSlug: string, provider: 'razorpay' | 'stripe') => {
    try {
      const res = await apiFetch('/api/billing/checkout', {
        method: 'POST',
        body: JSON.stringify({ plan_slug: planSlug, provider, currency: provider === 'razorpay' ? 'INR' : 'USD' }),
      });
      toast(res.message || 'Order created.', 'success');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Credits & Billing</h1>
        <p className="text-sm text-ink-muted">Manage your credit balance, subscriptions, Razorpay (INR) & Stripe checkouts.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-line bg-surface-elevated p-5">
          <div className="text-xs text-ink-muted">Available Credits</div>
          <div className="mt-2 font-display text-3xl font-extrabold text-brand-400">{billing?.wallet?.balance ?? 0}</div>
        </div>
        <div className="rounded-2xl border border-line bg-surface-elevated p-5">
          <div className="text-xs text-ink-muted">Lifetime Earned</div>
          <div className="mt-2 font-display text-3xl font-extrabold">{billing?.wallet?.lifetime_earned ?? 0}</div>
        </div>
        <div className="rounded-2xl border border-line bg-surface-elevated p-5">
          <div className="text-xs text-ink-muted">Current Plan</div>
          <div className="mt-2 font-display text-2xl font-bold capitalize">{billing?.subscription?.plan_slug || 'free'}</div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((p) => (
          <div key={p.id} className="rounded-2xl border border-line bg-surface-elevated p-5 space-y-3">
            <h3 className="font-semibold">{p.name}</h3>
            <div className="text-2xl font-extrabold">${p.monthly_price_usd}<span className="text-xs text-ink-muted"> / mo</span></div>
            <div className="text-xs text-ink-subtle">{p.credits_per_month} credits / month • ₹{p.monthly_price_inr}</div>
            {p.monthly_price_usd > 0 && (
              <div className="flex flex-col gap-2 pt-2">
                <button onClick={() => handleCheckout(p.slug, 'razorpay')} className="btn-primary text-xs">
                  <CreditCard className="h-3.5 w-3.5" /> Pay with Razorpay (INR)
                </button>
                <button onClick={() => handleCheckout(p.slug, 'stripe')} className="btn-secondary text-xs">
                  Pay with Stripe (USD)
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-line bg-surface-elevated p-5">
        <h2 className="font-semibold mb-3">Credit Transaction History</h2>
        <div className="space-y-2 text-xs">
          {(billing?.credit_transactions || []).map((t: any) => (
            <div key={t.id} className="flex items-center justify-between border-b border-line pb-2">
              <div>
                <div className="font-medium">{t.description || t.tx_type}</div>
                <div className="text-ink-subtle">{new Date(t.created_at).toLocaleString()}</div>
              </div>
              <span className={`font-bold ${t.amount >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {t.amount >= 0 ? `+${t.amount}` : t.amount}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();
  const [fullName, setFullName] = useState(user?.profile?.full_name || '');
  const [company, setCompany] = useState(user?.profile?.company || '');
  const [lang, setLang] = useState(user?.profile?.preferred_language || 'en');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ full_name: fullName, company, preferred_language: lang }),
      });
      await refreshUser();
      toast('Profile updated.', 'success');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Account Settings</h1>
        <p className="text-sm text-ink-muted">Update your profile, language preference, and account details.</p>
      </div>
      <form onSubmit={handleSave} className="rounded-2xl border border-line bg-surface-elevated p-6 space-y-4">
        <div>
          <label className="text-xs text-ink-muted">Email</label>
          <input value={user?.email || ''} disabled className="input-field mt-1 opacity-60" />
        </div>
        <div>
          <label className="text-xs text-ink-muted">Full Name</label>
          <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="input-field mt-1" />
        </div>
        <div>
          <label className="text-xs text-ink-muted">Company / Channel</label>
          <input value={company} onChange={(e) => setCompany(e.target.value)} className="input-field mt-1" />
        </div>
        <div>
          <label className="text-xs text-ink-muted">Default Transcription Language</label>
          <select value={lang} onChange={(e) => setLang(e.target.value)} className="input-field mt-1">
            <option value="en">English</option>
            <option value="hi">Hindi</option>
            <option value="te">Telugu</option>
          </select>
        </div>
        <button type="submit" className="btn-primary">Save Changes</button>
      </form>
    </div>
  );
}

export function HelpCenterPage() {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [tickets, setTickets] = useState<any[]>([]);
  const { toast } = useToast();

  const load = () => {
    apiFetch<{ tickets: any[] }>('/api/support/tickets').then((d) => setTickets(d.tickets)).catch(() => {});
  };
  useEffect(load, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/support/tickets', { method: 'POST', body: JSON.stringify({ subject, message }) });
      setSubject('');
      setMessage('');
      toast('Support ticket submitted.', 'success');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold flex items-center gap-2"><HelpCircle className="h-6 w-6 text-brand-400" /> Help Center</h1>
        <p className="text-sm text-ink-muted">Open a support ticket or check setup instructions for FFmpeg, Whisper, Gemini & OAuth.</p>
      </div>
      <form onSubmit={submit} className="rounded-2xl border border-line bg-surface-elevated p-6 space-y-4">
        <input required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" className="input-field" />
        <textarea required rows={4} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Describe your issue or question..." className="input-field" />
        <button type="submit" className="btn-primary">Submit Support Ticket</button>
      </form>
      {tickets.length > 0 && (
        <div className="space-y-2">
          {tickets.map((t) => (
            <div key={t.id} className="rounded-xl border border-line bg-surface-elevated p-4 flex items-center justify-between text-sm">
              <span className="font-medium">{t.subject}</span>
              <span className="text-xs text-ink-subtle uppercase flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> {t.status}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
