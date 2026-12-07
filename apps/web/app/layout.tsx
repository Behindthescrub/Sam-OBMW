import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Sam-OBMW · Superadmin Console',
  description: 'Platform administration for the Sam Khata udhaar network',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
