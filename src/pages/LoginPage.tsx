import React, { useState } from 'react';
import { Lock, Mail, ArrowRight, ShieldCheck } from 'lucide-react';
import { api, setToken } from '../api';
import type { User } from '../types';
import { btnPrimaryCls, FormField, inputCls } from '../components/UI';

export function LoginPage({ onLogin }: { onLogin: (user: User) => void }) {
  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      if (mode === 'forgot') {
        const res = await api<{ message: string }>('/api/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
        setInfo(res.message);
      } else {
        const res = await api<{ token: string; user: User }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setToken(res.token);
        onLogin(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(role: 'admin' | 'employee') {
    setMode('login');
    setError('');
    if (role === 'admin') {
      setEmail('admin@cybernet.in');
      setPassword('Admin@123');
    } else {
      setEmail('rahul@cybernet.in');
      setPassword('Sales@123');
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Left Brand Context Panel */}
      <div className="hidden lg:flex lg:w-[46%] flex-col justify-between bg-white border-r border-slate-200 p-12">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-700 text-white font-bold text-sm">
              CN
            </div>
            <span className="text-lg font-bold tracking-tight text-slate-900">CyberNet CRM</span>
          </div>
          <h1 className="mt-14 text-3xl font-semibold tracking-tight text-slate-900 leading-tight max-w-md [text-wrap:balance]">
            Service Proposal &amp; Lead Management Portal
          </h1>
          <p className="mt-4 text-sm text-slate-600 leading-relaxed max-w-md">
            Qualify local business leads, verify online presence opportunities, build multi-service INR proposals, share via WhatsApp Click-to-Chat, and track conversions from one clean workspace.
          </p>

          <dl className="mt-12 grid grid-cols-1 gap-5 max-w-md border-t border-slate-200 pt-8 text-sm">
            <div>
              <dt className="font-semibold text-slate-900">Structured Business Profiling</dt>
              <dd className="mt-0.5 text-slate-500">Manual verification for Google Business Profile, website quality, and identified needs before pitching.</dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-900">Multi-Service Proposals &amp; Versioning</dt>
              <dd className="mt-0.5 text-slate-500">Combine services and plans with custom discounts, GST, printable A4 views, and preserved revision history.</dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-900">Honest WhatsApp Tracking</dt>
              <dd className="mt-0.5 text-slate-500">Separately records link opened, manual send confirmation, client replies, and final acceptance.</dd>
            </div>
          </dl>
        </div>

        <p className="text-xs text-slate-400">
          CyberNet Digital Solutions · Role-Based Access Control (Admin &amp; Sales Executives)
        </p>
      </div>

      {/* Right Login Card */}
      <div className="flex flex-1 items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="flex items-center gap-2.5 lg:hidden mb-6">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-700 text-white font-bold text-xs">
              CN
            </div>
            <span className="text-base font-bold text-slate-900">CyberNet CRM</span>
          </div>

          <h2 className="text-xl font-semibold text-slate-900">
            {mode === 'login' ? 'Sign in to your account' : 'Reset your password'}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {mode === 'login'
              ? 'Enter your CyberNet CRM credentials to continue.'
              : 'Request an administrator-assisted password reset.'}
          </p>

          {error && (
            <div className="mt-4 rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              {error}
            </div>
          )}
          {info && (
            <div className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
              {info}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <FormField label="Email Address" required>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@cybernet.in"
                  className={`${inputCls} pl-9`}
                />
              </div>
            </FormField>

            {mode === 'login' && (
              <FormField label="Password" required>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className={`${inputCls} pl-9`}
                  />
                </div>
              </FormField>
            )}

            <button type="submit" disabled={loading} className={`${btnPrimaryCls} w-full py-2.5 text-sm`}>
              {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Submit Reset Request'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-4 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'forgot' : 'login');
                setError('');
                setInfo('');
              }}
              className="font-medium text-blue-700 hover:underline"
            >
              {mode === 'login' ? 'Forgot password?' : 'Back to sign in'}
            </button>
            <span className="inline-flex items-center gap-1 text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5" /> Secured session
            </span>
          </div>

          <div className="mt-6 border-t border-slate-200 pt-5">
            <p className="text-xs font-medium text-slate-700 mb-2.5">Quick Demo Access</p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => fillDemo('admin')}
                className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs transition-colors hover:border-blue-300 hover:bg-blue-50/40"
              >
                <div className="font-semibold text-slate-900">Admin Account</div>
                <div className="mt-0.5 font-mono text-[11px] text-slate-500 truncate">admin@cybernet.in</div>
              </button>
              <button
                type="button"
                onClick={() => fillDemo('employee')}
                className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs transition-colors hover:border-blue-300 hover:bg-blue-50/40"
              >
                <div className="font-semibold text-slate-900">Sales Executive</div>
                <div className="mt-0.5 font-mono text-[11px] text-slate-500 truncate">rahul@cybernet.in</div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
