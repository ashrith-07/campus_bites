import Link from 'next/link';
import { ArrowLeft, BellRing, Clock3, ShieldCheck } from 'lucide-react';
import { Logo } from '@/components/ui/logo';

const FEATURES = [
  { icon: Clock3, title: 'Skip the queue', text: 'Order from class, the library or your room.' },
  { icon: BellRing, title: 'Live order updates', text: 'Know the moment your food is ready.' },
  { icon: ShieldCheck, title: 'Quick checkout', text: 'Prices are confirmed before you pay.' },
];

export default function AuthLayout({ children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="relative hidden overflow-hidden bg-ink lg:block">
        <img
          src="https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=1400&q=80"
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/75 to-ink/35" />
        <div className="relative flex h-full flex-col justify-between p-10 xl:p-12">
          <Logo inverted />
          <div className="max-w-md">
            <h2 className="text-3xl font-bold leading-tight tracking-tight text-ink-foreground xl:text-4xl">
              Your campus kitchen, one tap away.
            </h2>
            <ul className="mt-8 space-y-5">
              {FEATURES.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/10 text-ink-foreground ring-1 ring-inset ring-white/15">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-semibold text-ink-foreground">{title}</p>
                    <p className="text-sm text-ink-foreground/70">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-sm text-ink-foreground/55">Pickup only · Freshly prepared on campus</p>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col bg-card px-6 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <div className="lg:hidden">
            <Logo />
          </div>
          <Link
            href="/"
            className="ml-auto inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> Back to menu
          </Link>
        </div>
        <main className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-[400px] py-10">{children}</div>
        </main>
      </div>
    </div>
  );
}
