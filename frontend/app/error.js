'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { RotateCcw } from 'lucide-react';
import { Logo } from '@/components/ui/logo';
import { Button, buttonClasses } from '@/components/ui/button';

export default function Error({ error, reset }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="container flex h-16 items-center">
        <Logo />
      </header>
      <main id="main" className="container flex flex-1 flex-col items-center justify-center pb-24 text-center">
        <p className="text-sm font-semibold uppercase tracking-wider text-destructive">Something went wrong</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">This page hit an error</h1>
        <p className="mt-3 max-w-md text-muted-foreground">
          It&apos;s not you. Try again, and if it keeps happening, come back in a few minutes.
        </p>
        {error?.digest && <p className="mt-2 font-mono text-xs text-muted-foreground">Reference: {error.digest}</p>}
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Button size="lg" onClick={reset}>
            <RotateCcw className="h-4 w-4" /> Try again
          </Button>
          <Link href="/" className={buttonClasses({ variant: 'outline', size: 'lg' })}>
            Back to menu
          </Link>
        </div>
      </main>
    </div>
  );
}
