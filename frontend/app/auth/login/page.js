'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Check, Store, UserRound } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { PasswordInput } from '@/components/ui/password-input';
import { Alert } from '@/components/ui/feedback';
import { safeNext } from '@/lib/navigation';
import { cn } from '@/lib/utils';

// Public demo logins. The backend seed (prisma/seed.js, DEMO_ACCOUNTS) creates
// these exact accounts, so keep the two lists in sync.
// Set NEXT_PUBLIC_DEMO_LOGIN=off to hide them.
const SHOW_DEMO = process.env.NEXT_PUBLIC_DEMO_LOGIN !== 'off';
const DEMO_ACCOUNTS = [
  {
    key: 'customer',
    label: 'Customer',
    description: 'Browse the menu, order and track',
    icon: UserRound,
    email: 'demo.student@campusbites.app',
    password: 'DemoStudent@123',
  },
  {
    key: 'vendor',
    label: 'Kitchen staff',
    description: 'Manage live orders and the menu',
    icon: Store,
    email: 'demo.vendor@campusbites.app',
    password: 'DemoVendor@123',
  },
];

export default function LoginPage() {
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
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    const result = await login(form.email, form.password);
    if (result.success) {
      router.replace(next || (result.user.role === 'VENDOR' ? '/vendor' : '/'));
      return;
    }
    setError(result.error || 'Sign in failed. Please try again.');
    setLoading(false);
  };

  const fillDemo = (account) => {
    setForm({ email: account.email, password: account.password });
    setError('');
  };

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-foreground">Sign in to Campus Bites</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">
        {next === '/checkout' ? 'Sign in to finish your order.' : 'Order ahead and follow your food live.'}
      </p>

      {(sessionExpired || error) && (
        <div className="mt-6 space-y-3">
          {sessionExpired && !error && (
            <Alert tone="info" title="Your session expired">
              Please log in again to continue.
            </Alert>
          )}
          {error && <Alert tone="destructive">{error}</Alert>}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <Field label="Email">
          {(props) => (
            <Input
              {...props}
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@university.edu"
              required
            />
          )}
        </Field>
        <Field label="Password">
          {(props) => (
            <PasswordInput
              {...props}
              autoComplete="current-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Enter your password"
              required
            />
          )}
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          {loading ? 'Signing in' : 'Sign in'}
        </Button>
      </form>

      {SHOW_DEMO && (
        <section className="mt-8" aria-labelledby="demo-heading">
          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-border" />
            <h2 id="demo-heading" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Explore with a demo account
            </h2>
            <div className="h-px flex-1 bg-border" />
          </div>
          <div className="mt-4 grid gap-2.5">
            {DEMO_ACCOUNTS.map((account) => {
              const selected = form.email === account.email;
              const Icon = account.icon;
              return (
                <button
                  key={account.key}
                  type="button"
                  onClick={() => fillDemo(account)}
                  aria-pressed={selected}
                  aria-label={`Use the ${account.label.toLowerCase()} demo account`}
                  className={cn(
                    'flex items-center gap-3 rounded-lg border p-3 text-left transition-colors',
                    selected ? 'border-primary bg-primary-soft' : 'bg-card hover:bg-muted',
                  )}
                >
                  <span
                    className={cn(
                      'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                      selected ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground',
                    )}
                  >
                    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-foreground">{account.label}</span>
                    <span className="block truncate text-xs text-muted-foreground">{account.description}</span>
                  </span>
                  {selected ? (
                    <span className="flex items-center gap-1 text-xs font-semibold text-primary">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" /> Filled in
                    </span>
                  ) : (
                    <span className="text-xs font-semibold text-muted-foreground">Use</span>
                  )}
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Choosing one fills in the form. Then press Sign in.</p>
        </section>
      )}

      <p className="mt-8 text-center text-sm text-muted-foreground">
        New to Campus Bites?{' '}
        <Link
          href={next ? `/auth/signup?next=${encodeURIComponent(next)}` : '/auth/signup'}
          className="font-semibold text-primary hover:underline"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}
