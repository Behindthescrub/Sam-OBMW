import { Redirect } from 'expo-router';
import { useAuth } from '../../src/lib/auth';

/* User layout: guards every user route. Renders the tabs (children) when the
   signed-in user is a USER; sends everyone else where they belong. */
export default function UserLayout() {
  const { profile, loading } = useAuth();
  if (loading) return null;
  if (!profile) return <Redirect href="/(auth)/login" />;
  if (profile.role === 'OWNER') return <Redirect href="/(owner)/tabs/home" />;
  if (profile.role !== 'USER') return <Redirect href="/(auth)/login" />;
  return null; // render children (the tabs)
}
