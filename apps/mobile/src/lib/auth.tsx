import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Modal, View, Text, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import * as Updates from 'expo-updates';
import Constants from 'expo-constants';
import { supabase } from './supabase';
import type { Profile, MobileConfig } from './types';

interface AuthState {
  profile: Profile | null;
  loading: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthCtx = createContext<AuthState>({
  profile: null,
  loading: true,
  signOut: async () => {},
  refreshProfile: async () => {},
});

export const useAuth = () => useContext(AuthCtx);

/* --------------------------------------------------------------------------
   version compare: 1.2.10 > 1.2.9 > 1.2 > 1.1.9
   -------------------------------------------------------------------------- */
function versionLt(a: string, b: string): boolean {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] || 0;
    const y = pb[i] || 0;
    if (x < y) return true;
    if (x > y) return false;
  }
  return false;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [forceUpdate, setForceUpdate] = useState<MobileConfig | null>(null);
  // the auth state we last routed for ('anon' = signed out). Routing must run
  // again whenever this changes — e.g. after a login — but not on every
  // profile refresh, which would remount the screen the user is on.
  const routedFor = useRef<string | null>(null);

  /* ---- 1) force-update / maintenance gate (runs before anything else) ---- */
  useEffect(() => {
    (async () => {
      try {
        const { data, error } = await supabase
          .from('app_config')
          .select('value')
          .eq('key', 'mobile')
          .single();
        if (!error && data?.value) {
          const cfg = data.value as MobileConfig;
          const current = Constants.expoConfig?.version ?? '1.0.0';
          if (cfg.maintenance_mode) {
            setForceUpdate({ ...cfg, message: cfg.message || 'We are doing scheduled maintenance. Please check back soon.' });
            return;
          }
          if (cfg.min_required_version && versionLt(current, cfg.min_required_version)) {
            setForceUpdate(cfg);
            return;
          }
        }
      } catch {
        /* config unreachable — let the user in; DB errors surface in screens */
      }

      /* ---- 2) session + profile ---- */
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        const { data: p } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .single();
        if (p) {
          if (p.is_blocked) {
            await supabase.auth.signOut();
            Alert.alert('Account blocked', 'Your account has been suspended. Contact support.');
          } else {
            setProfile(p as Profile);
          }
        }
      }
      setLoading(false);
    })();
  }, []);

  /* ---- 3) auth state changes ---- */
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_e, session) => {
      if (!session) {
        setProfile(null);
        return;
      }
      const { data: p } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();
      if (p) {
        if (p.is_blocked) {
          await supabase.auth.signOut();
          Alert.alert('Account blocked', 'Your account has been suspended. Contact support.');
          return;
        }
        setProfile(p as Profile);
      } else {
        // Signed in but no profile row (signup trigger failed): signing out
        // with a clear message beats silently staying on the login screen.
        await supabase.auth.signOut();
        Alert.alert('Account incomplete', 'Your account is missing its profile. Please contact support.');
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  /* ---- 4) role-based routing; runs whenever the signed-in state changes ----
     The ref records which auth state we last routed for: routing must run
     again after a login (or the user stays on the login screen forever, even
     though the sign-in succeeded server-side — 36 sessions in 8 minutes on
     the first real login), but not on every profile refresh, which would
     remount the screen the user is on. */
  useEffect(() => {
    if (loading || forceUpdate) return;
    const authState = profile ? profile.role : 'anon';
    if (routedFor.current === authState) return; // already showing this state
    routedFor.current = authState;
    if (!profile) {
      router.replace('/(auth)/login');
    } else if (profile.role === 'SUPERADMIN') {
      // Block superadmin from the mobile app per spec.
      (async () => {
        await supabase.auth.signOut();
      })();
      Alert.alert(
        'Use the web portal',
        'Superadmin accounts cannot use the mobile app. Please sign in at the Hisab Khitab web dashboard.',
        [{ text: 'OK' }]
      );
      router.replace('/(auth)/login');
    } else if (profile.role === 'OWNER') {
      router.replace('/(owner)/tabs/home');
    } else {
      router.replace('/(user)/tabs/khata');
    }
  }, [loading, profile, forceUpdate]);

  /* ---- 5) silent OTA check on load ---- */
  useEffect(() => {
    (async () => {
      if (__DEV__) return; // never hot-swap during development
      try {
        const check = await Updates.checkForUpdateAsync();
        if (check.isAvailable) {
          await Updates.fetchUpdateAsync();
          // Apply on next relaunch; ON_LOAD policy already reloads on open.
          if (check.isAvailable) {
            // extra safety: apply immediately if manifest is ready
            await Updates.reloadAsync().catch(() => {});
          }
        }
      } catch {
        /* offline / no update — silent */
      }
    })();
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    setProfile(null);
    router.replace('/(auth)/login');
  };
  // manual sign-out from a screen button: the auth listener fires too, this
  // just makes the navigation immediate.

  const refreshProfile = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const { data: p } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .single();
    if (p) setProfile(p as Profile);
  };

  if (forceUpdate) {
    return (
      <Modal visible transparent={false} animationType="fade">
        <View style={styles.center}>
          <Text style={styles.emoji}>⬆️</Text>
          <Text style={styles.title}>Update Required</Text>
          <Text style={styles.body}>
            {forceUpdate.message ||
              'A new version of Hisab Khitab is required to continue. Please update from the Play Store.'}
          </Text>
          <Text style={styles.versions}>
            You have {Constants.expoConfig?.version ?? '1.0.0'} · Need {forceUpdate.min_required_version}
          </Text>
          <View style={styles.btnWrap}>
            <Text
              style={styles.btn}
              onPress={() => Linking.openURL(forceUpdate.store_url)}
            >
              Open Play Store
            </Text>
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <AuthCtx.Provider value={{ profile, loading, signOut, refreshProfile }}>
      {loading ? (
        <View style={[styles.center, { backgroundColor: '#f2f4f8' }]}>
          <ActivityIndicator size="large" color="#0e7a4f" />
        </View>
      ) : (
        children
      )}
    </AuthCtx.Provider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: '#fff' },
  emoji: { fontSize: 52, marginBottom: 8 },
  title: { fontSize: 22, fontWeight: '800', color: '#1c2430', marginBottom: 8 },
  body: { fontSize: 15, color: '#6b7686', textAlign: 'center', lineHeight: 22, marginBottom: 10 },
  versions: { fontSize: 13, color: '#9aa3b2', marginBottom: 22 },
  btnWrap: { backgroundColor: '#0e7a4f', borderRadius: 12, paddingVertical: 13, paddingHorizontal: 34 },
  btn: { color: '#fff', fontWeight: '800', fontSize: 15 },
});
