'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  Building2,
  Lock,
  Mail,
  Eye,
  EyeOff,
  Sparkles,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Server,
  UserCheck,
  KeyRound,
  RefreshCw,
  LogOut,
  ChevronRight,
} from 'lucide-react';
import { LoginType, AuthApiResponse } from '@/types/auth';
import { API_ENDPOINTS } from '@/lib/apiConfig';

export default function LoginPage() {
  const router = useRouter();
  const [loginType, setLoginType] = useState<LoginType>('owner');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [rememberMe, setRememberMe] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successResponse, setSuccessResponse] = useState<AuthApiResponse | null>(null);

  // If already logged in, redirect straight to dashboard
  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('leadlens_access_token');
      if (token) {
        router.replace('/');
      }
    }
  }, [router]);

  // Toggle mode & reset credentials
  const handleTabSwitch = (type: LoginType) => {
    setLoginType(type);
    setErrorMsg(null);
    setSuccessResponse(null);
    setEmail('');
    setPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg(null);
    setSuccessResponse(null);

    const apiRoute = '/api/owner/login';

    try {
      const res = await fetch(apiRoute, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, loginType }),
      });

      const data: AuthApiResponse = await res.json();

      if (!res.ok || data.status === 'error') {
        throw new Error(data.message || 'Invalid email or password credentials');
      }

      setSuccessResponse(data);

      // Store access token in localStorage & cookies for client-side API calls and SSR/middleware
      if (data.token || data.data?.access_token) {
        const token = data.token || data.data?.access_token;
        if (token) {
          localStorage.setItem('leadlens_access_token', token);
          localStorage.setItem('leadlens_user_role', loginType);
          const maxAge = rememberMe ? 60 * 60 * 24 * 7 : 60 * 60 * 24;
          document.cookie = `leadlens_access_token=${token}; path=/; max-age=${maxAge}; SameSite=Lax`;
          document.cookie = `owner_token=${token}; path=/; max-age=${maxAge}; SameSite=Lax`;
          if (data.user) {
            localStorage.setItem('leadlens_user_info', JSON.stringify(data.user));
          }
        }
      }

      // Auto-redirect to dashboard if owner login
      if (loginType === 'owner') {
        setTimeout(() => {
          router.push('/');
        }, 1000);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Login failed. Please verify server connection.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between selection:bg-emerald-500 selection:text-slate-950 relative overflow-hidden font-sans">
      {/* Dynamic Background Mesh Gradients */}
      <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-emerald-600/10 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] bg-teal-600/10 rounded-full blur-[140px] pointer-events-none" />

      {/* Header Bar */}
      <header className="px-6 py-5 border-b border-slate-800/80 bg-slate-950/60 backdrop-blur-xl flex items-center justify-between z-10">
        <div className="flex items-center space-x-3.5">
          <Image
            src="/leadlens_logo.svg"
            alt="LeadLens Logo"
            width={140}
            height={38}
            priority
            className="h-8.5 w-auto object-contain"
          />
          <span className="inline-block px-2.5 py-0.5 rounded-md text-[10px] font-extrabold tracking-widest bg-[#0A263D] text-[#38BDF8] border border-[#0284C7]/40 uppercase shadow-sm">
            OWNER PORTAL
          </span>
        </div>

        <div className="flex items-center space-x-2 bg-slate-900 border border-slate-800 px-3.5 py-1.5 rounded-xl text-slate-400 text-xs">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span className="font-semibold text-slate-300">Enterprise Authentication</span>
        </div>
      </header>

      {/* Main Login Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-12 z-10">
        <div className="w-full max-w-lg space-y-6">
          {/* Main Card Container */}
          <div className="bg-slate-900/90 border border-slate-800/90 rounded-3xl shadow-2xl p-6 sm:p-8 backdrop-blur-2xl relative overflow-hidden">
            {/* Header Badge */}
            <div className="text-center space-y-2 mb-6">
              <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-slate-950 border border-slate-800 text-xs font-semibold text-emerald-400 mb-1">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
                <span>Authentication Portal</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">Welcome Back</h1>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                Sign in to access your LeadLens owner administration tools.
              </p>
            </div>

            {/* Error Notification Banner */}
            {errorMsg && (
              <div className="mb-6 bg-rose-950/80 border border-rose-800/90 rounded-2xl p-4 flex items-start space-x-3 text-rose-200 text-xs animate-shake">
                <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                <div className="flex-1 leading-relaxed">
                  <span className="font-bold text-rose-300 block mb-0.5">Authentication Failed</span>
                  {errorMsg}
                </div>
              </div>
            )}

            {/* Success Notification Banner */}
            {successResponse && (
              <div className="mb-6 bg-emerald-950/90 border border-emerald-800/90 rounded-2xl p-4 space-y-3 text-emerald-200 text-xs animate-fadeIn">
                <div className="flex items-center space-x-2.5 font-bold text-emerald-300 text-sm">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  <span>Login Successful!</span>
                </div>
                <div className="space-y-1 font-mono text-[11px] bg-slate-950/80 p-3 rounded-xl border border-slate-800">
                  <div className="truncate text-slate-400">
                    <span className="text-emerald-400 font-bold">Token Type:</span> {successResponse.data?.token_type || 'bearer'}
                  </div>
                  <div className="truncate text-slate-400">
                    <span className="text-emerald-400 font-bold">JWT Token:</span> {(successResponse.token || successResponse.data?.access_token || '').slice(0, 32)}...
                  </div>
                  {successResponse.user && (
                    <div className="text-slate-400">
                      <span className="text-emerald-400 font-bold">User:</span> {successResponse.user.name} ({successResponse.user.email})
                    </div>
                  )}
                  {successResponse.mustChangePassword && (
                    <div className="text-amber-400 font-bold mt-1">
                      ⚠️ Password change required via POST /auth/change-password
                    </div>
                  )}
                </div>
                {loginType === 'owner' && (
                  <p className="text-[11px] text-emerald-400/90 italic font-semibold">
                    Redirecting to Owner Portal Dashboard in 1.5 seconds...
                  </p>
                )}
              </div>
            )}

            {/* Login Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Email Input */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300 flex items-center justify-between">
                  <span>Work Email Address</span>
                  <span className="text-[11px] text-slate-500 font-normal">
                    Internal staff email
                  </span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="user@example.com"
                    className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl pl-10 pr-4 py-3 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-emerald-500/50 transition-all font-mono"
                  />
                </div>
              </div>

              {/* Password Input */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-300">Password</label>
                  <a
                    href="#forgot-password"
                    onClick={(e) => {
                      e.preventDefault();
                      alert('Password reset link has been requested for ' + email);
                    }}
                    className="text-[11px] text-emerald-400 hover:underline font-semibold"
                  >
                    Forgot Password?
                  </a>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl pl-10 pr-10 py-3 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-emerald-500/50 transition-all font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-500 hover:text-slate-300 transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Remember Me Checkbox */}
              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center space-x-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-slate-800 bg-slate-950 text-emerald-500 focus:ring-emerald-500/30 w-4 h-4 cursor-pointer"
                  />
                  <span className="text-xs text-slate-400 font-medium">Keep me signed in</span>
                </label>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-lg shadow-emerald-900/30 transition-all flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed group cursor-pointer"
              >
                {isLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Authenticating with Backend...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In to {loginType === 'owner' ? 'Owner Portal' : 'Client Space'}</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="py-4 text-center text-xs text-slate-500 border-t border-slate-900 bg-slate-950/80 z-10">
        &copy; 2026 LeadLens Owner Portal &bull; Enterprise SaaS Authentication
      </footer>
    </div>
  );
}
