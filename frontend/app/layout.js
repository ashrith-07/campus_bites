import { Inter } from 'next/font/google';
import './globals.css';
import Providers from '@/components/Providers';

const inter = Inter({ subsets: ['latin'], display: 'swap' });

// The layout is a Server Component again, so pages get real <title> and
// meta tags (the old 'use client' layout could not export metadata).
export const metadata = {
  title: { default: 'Campus Bites — Order food on campus', template: '%s · Campus Bites' },
  description: 'Order from your campus kitchen, track it live, and pick it up hot.',
};

export const viewport = {
  themeColor: '#ffffff',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
