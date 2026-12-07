import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Hisab Khitab — Udhaar khata, billing & inventory app',
  description:
    'Hisab Khitab: the mobile app for customers and shop owners — digital khata, billing and inventory. Platform admins sign in at /superadmin.',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-48.png', sizes: '48x48', type: 'image/png' },
    ],
    apple: '/favicon-180.png',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
