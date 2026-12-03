import Link from 'next/link';
import { Logo } from '@/components/ui/logo';
import { buttonClasses } from '@/components/ui/button';

export const metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="container flex h-16 items-center">
        <Logo />
      </header>
      <main id="main" className="container flex flex-1 flex-col items-center justify-center pb-24 text-center">
        <p className="text-sm font-semibold uppercase tracking-wider text-primary">404</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">We couldn&apos;t find that page</h1>
        <p className="mt-3 max-w-md text-muted-foreground">
          The link may be broken or the page may have moved. Head back to the menu to keep ordering.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link href="/" className={buttonClasses({ size: 'lg' })}>
            Back to menu
          </Link>
          <Link href="/profile" className={buttonClasses({ variant: 'outline', size: 'lg' })}>
            Your orders
          </Link>
        </div>
      </main>
    </div>
  );
}
