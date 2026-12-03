import { Inter } from 'next/font/google';
import './globals.css';
import Providers from '@/components/Providers';

const inter = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-sans' });

export const metadata = {
  title: { default: 'Campus Bites · Order ahead on campus', template: '%s · Campus Bites' },
  description: 'Order from the campus kitchen, follow your order live, and pick it up when it is ready.',
};

export const viewport = {
  themeColor: '#fbfaf8',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
