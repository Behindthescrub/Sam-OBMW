import { Link } from 'expo-router';
import {
  Text, TextInput, TouchableOpacity, View, StyleSheet,
  KeyboardAvoidingView, Platform, ActivityIndicator, Alert, ScrollView,
} from 'react-native';
import { useState } from 'react';
import { supabase } from '../../src/lib/supabase';
import { BrandLockup, Watermark } from '../../src/components/Brand';

export default function Login() {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    setErr('');
    if (!email.includes('@') || password.length < 6) {
      setErr('Enter a valid email and a password of at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName, phone } },
        });
        if (error) throw error;
        if (data.session && data.user) {
          // role defaults to USER via the DB trigger; router takes over
        } else {
          Alert.alert('Confirm your email', 'We sent you a confirmation link. Tap it, then log in.');
          setMode('login');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        // role routing happens in AuthProvider (incl. superadmin block)
      }
    } catch (e: any) {
      setErr(e.message || 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: '#f2f4f8' }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
        <Watermark size={230} />
        <BrandLockup compact />
        <Text style={styles.sub}>
          {mode === 'login' ? 'Welcome back — log in to your khata' : 'Create your account (customers)'}
        </Text>

        <View style={styles.card}>
          <View style={styles.tabs}>
            <TouchableOpacity
              style={[styles.tab, mode === 'login' && styles.tabOn]}
              onPress={() => { setMode('login'); setErr(''); }}
            >
              <Text style={[styles.tabText, mode === 'login' && styles.tabTextOn]}>Log in</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tab, mode === 'signup' && styles.tabOn]}
              onPress={() => { setMode('signup'); setErr(''); }}
            >
              <Text style={[styles.tabText, mode === 'signup' && styles.tabTextOn]}>Sign up</Text>
            </TouchableOpacity>
          </View>

          {mode === 'signup' && (
            <>
              <Text style={styles.label}>Full name</Text>
              <TextInput style={styles.input} value={fullName} onChangeText={setFullName}
                placeholder="Rahul Kumar" placeholderTextColor="#9aa3b2" autoCapitalize="words" />
              <Text style={styles.label}>Phone (the one your shopkeeper has)</Text>
              <TextInput style={styles.input} value={phone} onChangeText={setPhone}
                placeholder="9876543210" placeholderTextColor="#9aa3b2" keyboardType="phone-pad" />
            </>
          )}

          <Text style={styles.label}>Email</Text>
          <TextInput style={styles.input} value={email} onChangeText={setEmail}
            placeholder="you@example.com" placeholderTextColor="#9aa3b2"
            autoCapitalize="none" keyboardType="email-address" />
          <Text style={styles.label}>Password</Text>
          <TextInput style={styles.input} value={password} onChangeText={setPassword}
            placeholder="••••••••" placeholderTextColor="#9aa3b2" secureTextEntry />

          {err ? <Text style={styles.err}>{err}</Text> : null}

          <TouchableOpacity style={[styles.btn, busy && { opacity: 0.6 }]} onPress={submit} disabled={busy}>
            {busy
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.btnText}>{mode === 'login' ? 'Log in' : 'Create account'}</Text>}
          </TouchableOpacity>
        </View>

        <Text style={styles.foot}>
          Owner? Use the same app — choose "I own a shop" after signing up. {'\n'}
          Superadmin? Use the web dashboard only.
        </Text>
        <Text style={styles.brandFoot}>Hisab Khitab</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: { flexGrow: 1, justifyContent: 'center', padding: 22, paddingTop: 60, paddingBottom: 40 },
  sub: { textAlign: 'center', color: '#6b7686', marginBottom: 18, fontSize: 14 },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#e5e9f0' },
  tabs: { flexDirection: 'row', backgroundColor: '#e8ecf1', borderRadius: 10, padding: 4, marginBottom: 12 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 8 },
  tabOn: { backgroundColor: '#fff' },
  tabText: { fontWeight: '700', color: '#6b7686', fontSize: 13.5 },
  tabTextOn: { color: '#0b5c3d' },
  label: { fontSize: 12.5, fontWeight: '700', color: '#6b7686', marginTop: 10, marginBottom: 4 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cfd6e0', borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 11, fontSize: 15.5, color: '#1c2430' },
  err: { color: '#d9364a', backgroundColor: '#fdeaea', borderRadius: 8, padding: 9,
    marginTop: 10, fontSize: 13 },
  btn: { backgroundColor: '#0e7a4f', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 16 },
  btnText: { color: '#fff', fontWeight: '800', fontSize: 15.5 },
  foot: { textAlign: 'center', color: '#9aa3b2', fontSize: 12.5, marginTop: 16, lineHeight: 18 },
  brandFoot: { textAlign: 'center', color: '#c6cdd8', fontSize: 11, fontWeight: '800', letterSpacing: 0.5, marginTop: 10 },
});
