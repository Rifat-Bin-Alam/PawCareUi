'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  usePawCare,
  getDashboardRouteForRole,
  type FrontendRole,
} from '@/context/PawCareContext';
import { SiteFooter } from '@/components/shared';
import {
  PawPrint,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Sparkles,
  LogIn,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';

interface DemoAccount {
  name: string;
  roleTitle: string;
  role: FrontendRole;
  icon: string;
  email: string;
  password: string;
  color: string;
}

const DEV_DEMO_ACCOUNTS: DemoAccount[] = [
  {
    name: 'Labonno',
    roleTitle: 'Pet Owner',
    role: 'owner',
    icon: '🧑',
    email: 'labonno@gmail.com',
    password: 'Pawcare123!',
    color: 'bg-[#FAD4E8] text-rose-950 border-rose-200',
  },
  {
    name: 'Masum',
    roleTitle: 'Veterinarian',
    role: 'vet',
    icon: '👨‍⚕️',
    email: 'masum@gmail.com',
    password: 'Pawcare123!',
    color: 'bg-[#E6D7FF] text-purple-950 border-purple-200',
  },
  {
    name: 'Mini',
    roleTitle: 'Service Staff',
    role: 'provider',
    icon: '✂️',
    email: 'mini@gmail.com',
    password: 'Pawcare123!',
    color: 'bg-[#FFBE6B] text-amber-950 border-amber-200',
  },
  {
    name: 'Rifat',
    roleTitle: 'Administrator',
    role: 'admin',
    icon: '🛡️',
    email: 'rifat@gmail.com',
    password: 'Pawcare123!',
    color: 'bg-[#C8E283] text-emerald-950 border-emerald-200',
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { login } = usePawCare();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [loading, setLoading] = useState(false);

  async function performLogin(targetEmail: string, targetPassword: string) {
    setError('');
    setLoading(true);

    try {
      const loggedInUser = await login(targetEmail.trim(), targetPassword);
      const dashboard = getDashboardRouteForRole(loggedInUser.role);

      const params = new URLSearchParams(window.location.search);
      const requestedDestination = params.get('redirect');
      const isSafeLocalPath =
        Boolean(requestedDestination) &&
        requestedDestination!.startsWith('/') &&
        !requestedDestination!.startsWith('//') &&
        !requestedDestination!.includes('\\');

      const destination =
        loggedInUser.role === 'owner' && isSafeLocalPath
          ? requestedDestination!
          : dashboard;

      router.replace(destination);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to sign in. Please check your credentials.',
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await performLogin(email, password);
  }

  const showDemoHelpers = process.env.NODE_ENV !== 'production';

  return (
    <div className="min-h-screen flex flex-col justify-between bg-gradient-to-br from-[#240702] via-[#3a1508] to-[#240702]">
      <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-lg space-y-5">
          {/* Brand Header */}
          <div className="text-center">
            <Link
              href="/"
              className="inline-flex items-center justify-center w-16 h-16 rounded-3xl bg-[#F26419] mb-3 shadow-xl shadow-orange-500/30"
            >
              <PawPrint size={34} className="text-white" />
            </Link>
            <h1 className="text-3xl font-black text-white tracking-tight">
              PawCare Hub
            </h1>
            <p className="text-white/70 text-sm mt-1">
              Sign in to access your pet care dashboard
            </p>
          </div>

          <div className="bg-white rounded-3xl shadow-2xl p-6 sm:p-8 space-y-5">
            {showDemoHelpers && (
              <div className="space-y-2.5">
                <p className="text-xs font-extrabold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles size={14} className="text-[#F26419]" />
                  <span>Local Dev Demo Accounts (Seeded)</span>
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {DEV_DEMO_ACCOUNTS.map((demo) => (
                    <div
                      key={demo.email}
                      className={`p-3 rounded-2xl border ${demo.color} flex flex-col justify-between space-y-2`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xl">{demo.icon}</span>
                        <div className="min-w-0">
                          <p className="font-black text-sm leading-tight truncate">
                            {demo.name}
                          </p>
                          <p className="text-[11px] font-bold opacity-80">
                            {demo.roleTitle}
                          </p>
                        </div>
                      </div>
                      <p className="text-[10px] font-mono bg-white/75 px-2 py-0.5 rounded-md truncate">
                        {demo.email}
                      </p>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEmail(demo.email);
                            setPassword(demo.password);
                            setError('');
                            setFeedback(
                              `Auto-filled ${demo.name} (${demo.roleTitle}). Click Sign In to continue.`,
                            );
                          }}
                          className="flex-1 py-1 px-2 rounded-xl bg-white text-gray-800 text-[11px] font-bold border border-black/10 hover:bg-gray-50"
                        >
                          Auto-Fill
                        </button>
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() =>
                            performLogin(demo.email, demo.password)
                          }
                          className="flex-1 py-1 px-2 rounded-xl bg-[#240702] text-white text-[11px] font-bold hover:bg-[#3a1508] flex items-center justify-center gap-1 disabled:opacity-50"
                        >
                          Login <ArrowRight size={11} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="bg-red-50 border border-red-200 text-red-700 text-xs px-4 py-3 rounded-2xl font-medium"
              >
                {error}
              </div>
            )}

            {feedback && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs px-4 py-3 rounded-2xl font-semibold flex items-center gap-2">
                <CheckCircle2 size={16} className="shrink-0" />
                <span>{feedback}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="email"
                  className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    id="email"
                    type="email"
                    required
                    maxLength={254}
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-4 py-3 rounded-2xl border border-gray-200 text-sm focus:ring-2 focus:ring-[#F26419]/30 focus:border-[#F26419] outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    id="password"
                    type={showPw ? 'text' : 'password'}
                    required
                    minLength={8}
                    maxLength={72}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-10 pr-10 py-3 rounded-2xl border border-gray-200 text-sm focus:ring-2 focus:ring-[#F26419]/30 focus:border-[#F26419] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw(!showPw)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    aria-label="Toggle Password Visibility"
                  >
                    {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-2xl bg-[#F26419] text-white font-bold text-sm hover:bg-[#d9560f] transition shadow-lg shadow-orange-500/25 flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <LogIn size={16} />
                <span>{loading ? 'Signing in...' : 'Sign In to PawCare Hub'}</span>
              </button>
            </form>

            <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-xs text-gray-600">
              <span>
                New pet parent?{' '}
                <Link
                  href="/register"
                  className="font-bold text-[#F26419] hover:underline"
                >
                  Create Account
                </Link>
              </span>
              <Link href="/" className="text-gray-500 hover:underline">
                ← Home
              </Link>
            </div>
          </div>
        </div>
      </div>

      <SiteFooter />
    </div>
  );
}
