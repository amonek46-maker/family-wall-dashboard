import type { Metadata } from 'next';
import './globals.css';
import { Providers } from '@/components/Providers';

export const metadata: Metadata = {
  title: 'Family Wall Dashboard',
  description: 'Touchscreen Kiosk Hub',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-950 text-white antialiased select-none overflow-x-hidden">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
