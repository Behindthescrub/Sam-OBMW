import { Redirect } from 'expo-router';
import { useAuth } from '../../src/lib/auth';

/* User layout: guards every user route. */
export default function UserLayout() {
  const { profile, loading } = useAuth();
  if (loading) return null;
  if (!profile) return <Redirect href="/(auth)/login" />;
  if (profile.role !== 'USER') {
    return <Redirect href={profile.role === 'OWNER' ? '/(owner)/tabs/home' : '/(auth)/login'} />;
  }
  return <Redirect href="/(user)/tabs/khata" />;
}
