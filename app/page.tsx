import { redirect } from 'next/navigation';

export default function Home() {
  // The console lives at /shops; middleware will bounce to /login if signed out.
  redirect('/shops');
}
