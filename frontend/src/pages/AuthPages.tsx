import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Mail, Lock, User } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { apiFetch } from '../lib/api';

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-surface flex flex-col items-center justify-center p-4">
      <Link to="/" className="mb-8"><BrandLogo size="lg" /></Link>
      <div className="w-full max-w-md rounded-2xl border border-line bg-surface-elevated p-7 shadow-xl">
        <h1 className="font-display text-2xl font-bold">{title}</h1>
        <p className="mt-1.5 text-sm text-ink-muted">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(email, password);
      toast('Signed in successfully.', 'success');
      const pending = sessionStorage.getItem('cutpulse_pending_url');
      if (pending) {
        sessionStorage.removeItem('cutpulse_pending_url');
        navigate(`/dashboard/create?url=${encodeURIComponent(pending)}`);
      } else {
        navigate('/dashboard');
      }
    } catch (err: any) {
      toast(err.message || 'Sign in failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to access your CutPulse workspace.">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-ink-muted">Email</label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-3 h-4 w-4 text-ink-subtle" />
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input-field pl-10" placeholder="you@studio.com" />
          </div>
        </div>
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-ink-muted">Password</label>
            <Link to="/forgot-password" className="text-xs text-brand-400 hover:underline">Forgot password?</Link>
          </div>
          <div className="relative">
            <Lock className="absolute left-3.5 top-3 h-4 w-4 text-ink-subtle" />
            <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="input-field pl-10" placeholder="••••••••" />
          </div>
        </div>
        <button type="submit" disabled={loading} className="btn-primary w-full py-3">
          {loading ? 'Signing in...' : 'Sign In'} <ArrowRight className="h-4 w-4" />
        </button>
      </form>
      <p className="mt-5 text-center text-xs text-ink-muted">
        Don&apos;t have an account? <Link to="/register" className="font-semibold text-brand-400 hover:underline">Create one free</Link>
      </p>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await register(email, password, fullName);
      toast('Account created! 60 starter credits added.', 'success');
      const pending = sessionStorage.getItem('cutpulse_pending_url');
      if (pending) {
        sessionStorage.removeItem('cutpulse_pending_url');
        navigate(`/dashboard/create?url=${encodeURIComponent(pending)}`);
      } else {
        navigate('/dashboard');
      }
    } catch (err: any) {
      toast(err.message || 'Registration failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Create your workspace" subtitle="Start turning long videos into viral clips with 60 free credits.">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-ink-muted">Full Name</label>
          <div className="relative">
            <User className="absolute left-3.5 top-3 h-4 w-4 text-ink-subtle" />
            <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="input-field pl-10" placeholder="Alex Rivera" />
          </div>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-ink-muted">Email</label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-3 h-4 w-4 text-ink-subtle" />
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input-field pl-10" placeholder="you@studio.com" />
          </div>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-ink-muted">Password (min 8 chars)</label>
          <div className="relative">
            <Lock className="absolute left-3.5 top-3 h-4 w-4 text-ink-subtle" />
            <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="input-field pl-10" placeholder="At least 8 characters" />
          </div>
        </div>
        <button type="submit" disabled={loading} className="btn-primary w-full py-3">
          {loading ? 'Creating account...' : 'Start Creating Clips'} <ArrowRight className="h-4 w-4" />
        </button>
      </form>
      <p className="mt-5 text-center text-xs text-ink-muted">
        Already have an account? <Link to="/login" className="font-semibold text-brand-400 hover:underline">Sign in</Link>
      </p>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setSent(true);
      toast('Reset instructions prepared.', 'success');
    } catch (err: any) {
      toast(err.message || 'Could not process request.', 'error');
    }
  };

  return (
    <AuthShell title="Reset your password" subtitle="Enter your email address to receive reset instructions.">
      {sent ? (
        <div className="text-center space-y-4">
          <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto" />
          <p className="text-sm text-ink-muted">
            If an account matches <strong>{email}</strong>, password reset instructions have been prepared.
          </p>
          <Link to="/login" className="btn-secondary w-full">Back to Sign In</Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ink-muted">Email</label>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input-field" placeholder="you@studio.com" />
          </div>
          <button type="submit" className="btn-primary w-full py-3">Send Reset Link</button>
          <Link to="/login" className="block text-center text-xs text-ink-muted hover:text-ink">Back to login</Link>
        </form>
      )}
    </AuthShell>
  );
}
