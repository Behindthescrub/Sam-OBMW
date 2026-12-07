import { Redirect } from 'expo-router';
import { useAuth } from '../src/lib/auth';

/* Root index: the AuthProvider effect routes to login/owner/user after session
   resolves. Render nothing here; the provider's loading screen covers boot. */
export default function Index() {
  const { profile, loading } = useAuth();
  if (loading) return null;
  if (!profile) return <Redirect href="/(auth)/login" />;
  if (profile.role === 'OWNER') return <Redirect href="/(owner)/tabs/home" />;
  return <Redirect href="/(user)/tabs/khata" />;
}
