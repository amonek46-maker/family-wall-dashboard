import type { Metadata } from 'next';
import './globals.css';
import { Providers } from '@/components/Providers';

export const metadata: Metadata = {
  title: 'Family Wall Dashboard',
  description: 'Touchscreen Family Hub',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[#FAF8F5] text-stone-800 antialiased select-none overflow-x-hidden">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
