'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { safeNext } from '@/lib/navigation';
import Link from 'next/link';

// Public demo logins. The backend seed (prisma/seed.js, DEMO_ACCOUNTS) creates
// these exact accounts, so keep the two lists in sync.
// Set NEXT_PUBLIC_DEMO_LOGIN=off to hide the box.
const SHOW_DEMO = process.env.NEXT_PUBLIC_DEMO_LOGIN !== 'off';
const DEMO_ACCOUNTS = [
  {
    role: 'CUSTOMER',
    label: 'Customer',
    icon: '🎓',
    hint: 'Browse, order and track',
    email: 'demo.student@campusbites.app',
    password: 'DemoStudent@123',
  },
  {
    role: 'VENDOR',
    label: 'Vendor',
    icon: '👨‍🍳',
    hint: 'Manage orders and menu',
    email: 'demo.vendor@campusbites.app',
    password: 'DemoVendor@123',
  },
];

export default function LoginPage() {
  // useSearchParams needs a Suspense boundary in the App Router.
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNext(searchParams.get('next'));
  const { login, sessionExpired } = useAuth();
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const result = await login(formData.email, formData.password);

    if (result.success) {
      // Back to where the user was (e.g. checkout), else their home screen.
      router.replace(next || (result.user.role === 'VENDOR' ? '/vendor' : '/'));
      return;
    } else {
      setError(result.error || 'Login failed');
    }

    setLoading(false);
  };

  const fillDemo = (account) => {
    setFormData({ email: account.email, password: account.password });
    setError('');
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4 py-8">
      <div className="max-w-md w-full bg-card rounded-2xl p-8 shadow-elegant border border-border">
        <div className="text-center mb-8">
          <h1 className="font-serif text-3xl font-bold text-foreground mb-2">Welcome Back</h1>
          <p className="text-muted-foreground">Sign in to your account to continue ordering</p>
        </div>

        {sessionExpired && !error && (
          <div role="status" className="mb-4 p-3 bg-secondary/10 border border-secondary/30 rounded-lg">
            <p className="text-sm text-foreground">Your session expired. Please log in again to continue.</p>
          </div>
        )}

        {SHOW_DEMO && (
          <div className="mb-6 rounded-xl border border-secondary/30 bg-secondary/5 p-4">
            <div className="mb-3">
              <h2 className="text-sm font-bold text-foreground">Try the demo</h2>
              <p className="text-xs text-muted-foreground">Pick an account to fill in the form, then sign in.</p>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {DEMO_ACCOUNTS.map((account) => {
                const selected = formData.email === account.email;
                return (
                  <button
                    key={account.role}
                    type="button"
                    onClick={() => fillDemo(account)}
                    aria-pressed={selected}
                    aria-label={`Use the ${account.label.toLowerCase()} demo account`}
                    className={`rounded-lg border-2 bg-background p-3 text-left transition-colors hover:border-secondary ${
                      selected ? 'border-secondary' : 'border-border'
                    }`}
                  >
                    <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      <span aria-hidden="true">{account.icon}</span>
                      {account.label}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">{account.hint}</span>
                    <span className="mt-2 block break-all font-mono text-[11px] leading-relaxed text-foreground/80">
                      {account.email}
                      <br />
                      {account.password}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
            <p className="text-sm text-destructive">{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-sm font-semibold text-foreground mb-2">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="your.email@university.edu"
              className="w-full px-4 py-3 bg-background border-2 border-border rounded-xl focus:outline-none focus:border-secondary transition-colors"
              required
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-sm font-semibold text-foreground mb-2">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              placeholder="••••••••"
              className="w-full px-4 py-3 bg-background border-2 border-border rounded-xl focus:outline-none focus:border-secondary transition-colors"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-secondary text-secondary-foreground py-3 rounded-xl font-bold text-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="text-center mt-6 text-muted-foreground">
          Don't have an account?{' '}
          <Link href="/auth/signup" className="text-secondary font-semibold hover:underline">
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}
