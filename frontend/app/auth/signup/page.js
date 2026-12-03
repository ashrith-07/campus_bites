'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { PasswordInput } from '@/components/ui/password-input';
import { Alert } from '@/components/ui/feedback';
import { safeNext } from '@/lib/navigation';

const MIN_PASSWORD = 8;

export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <SignupForm />
    </Suspense>
  );
}

function SignupForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  const { signup } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const validate = () => {
    const found = {};
    if (form.name.trim().length < 2) found.name = 'Enter your name (at least 2 characters).';
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) found.email = 'Enter a valid email address.';
    if (form.password.length < MIN_PASSWORD) found.password = `Use at least ${MIN_PASSWORD} characters.`;
    setErrors(found);
    return Object.keys(found).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (!validate()) return;
    setLoading(true);
    const result = await signup(form.name.trim(), form.email.trim(), form.password);
    if (result.success) {
      router.replace(next || '/');
      return;
    }
    setError(result.error || 'We could not create your account. Please try again.');
    setLoading(false);
  };

  const set = (key) => (e) => {
    setForm({ ...form, [key]: e.target.value });
    if (errors[key]) setErrors({ ...errors, [key]: undefined });
  };

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-foreground">Create your account</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">It takes less than a minute. Then order straight away.</p>

      {error && (
        <Alert tone="destructive" className="mt-6">
          {error}
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
        <Field label="Full name" error={errors.name}>
          {(props) => (
            <Input {...props} autoComplete="name" value={form.name} onChange={set('name')} placeholder="Asha Rao" />
          )}
        </Field>
        <Field label="Email" error={errors.email}>
          {(props) => (
            <Input
              {...props}
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={set('email')}
              placeholder="you@university.edu"
            />
          )}
        </Field>
        <Field label="Password" error={errors.password} hint={`At least ${MIN_PASSWORD} characters.`}>
          {(props) => (
            <PasswordInput
              {...props}
              autoComplete="new-password"
              value={form.password}
              onChange={set('password')}
              placeholder="Create a password"
            />
          )}
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          {loading ? 'Creating account' : 'Create account'}
        </Button>
      </form>

      <p className="mt-8 text-center text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link
          href={next ? `/auth/login?next=${encodeURIComponent(next)}` : '/auth/login'}
          className="font-semibold text-primary hover:underline"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
