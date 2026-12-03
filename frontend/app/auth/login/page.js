'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { safeNext } from '@/lib/navigation';
import Link from 'next/link';

// Optional public demo account, shown only when both are configured.
const DEMO_EMAIL = process.env.NEXT_PUBLIC_DEMO_VENDOR_EMAIL;
const DEMO_PASSWORD = process.env.NEXT_PUBLIC_DEMO_VENDOR_PASSWORD;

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

  
  const fillDemoCredentials = () => {
    setFormData({
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD
    });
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

        {DEMO_EMAIL && DEMO_PASSWORD && (
        <div className="mb-6 p-4 bg-gradient-to-r from-secondary/10 to-secondary/5 border-2 border-secondary/30 rounded-xl">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0 w-8 h-8 bg-secondary rounded-full flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-bold text-foreground mb-1">Demo Vendor Account</h3>
              <p className="text-xs text-muted-foreground mb-2">Try the vendor dashboard with demo credentials</p>
              <div className="bg-background/50 rounded-lg p-2 mb-2 font-mono text-xs">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-muted-foreground">Email:</span>
                  <span className="text-foreground font-semibold">{DEMO_EMAIL}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">Pass:</span>
                  <span className="text-foreground font-semibold">{DEMO_PASSWORD}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={fillDemoCredentials}
                className="text-xs bg-secondary text-white px-3 py-1.5 rounded-lg font-semibold hover:opacity-90 transition-opacity"
              >
                Auto-fill Demo Credentials
              </button>
            </div>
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
