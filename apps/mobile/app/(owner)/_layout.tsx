import { Redirect } from 'expo-router';
import { useAuth } from '../../src/lib/auth';
import { Text, View } from 'react-native';

/* Owner layout: guards every owner route. If the signed-in user is not an
   OWNER, bounce them to their correct home. */
export default function OwnerLayout() {
  const { profile, loading } = useAuth();
  if (loading) return null;
  if (!profile) return <Redirect href="/(auth)/login" />;
  if (profile.role === 'USER') return <Redirect href="/(user)/tabs/khata" />;
  if (profile.role !== 'OWNER') return <Redirect href="/(auth)/login" />;
  // shop suspended/pending: show status screen instead of billing tools
  if (profile.shop_id === null) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: '#fff' }}>
        <Text style={{ fontSize: 46, marginBottom: 8 }}>🏪</Text>
        <Text style={{ fontSize: 20, fontWeight: '800', color: '#1c2430' }}>Set up your shop</Text>
        <Text style={{ color: '#6b7686', textAlign: 'center', marginTop: 8, lineHeight: 21 }}>
          Your owner account is ready but has no shop yet. Ask the platform admin to approve your shop,
          or create it from the owner home screen once granted.
        </Text>
      </View>
    );
  }
  return null; // render children (the tabs)
}
