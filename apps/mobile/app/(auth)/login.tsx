import { Link } from 'expo-router';
import {
  Text, TextInput, TouchableOpacity, View, StyleSheet,
  KeyboardAvoidingView, Platform, ActivityIndicator, Alert, ScrollView,
} from 'react-native';
import { useState } from 'react';
import { supabase } from '../../src/lib/supabase';
import { BrandLockup, Watermark } from '../../src/components/Brand';

export default function Login() {
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  // set when an email exists but was never confirmed — shows the resend button
  const [unconfirmed, setUnconfirmed] = useState('');

  const reset = (m: 'login' | 'signup' | 'forgot') => {
    setMode(m); setErr(''); setUnconfirmed('');
  };

  const submit = async () => {
    setErr(''); setUnconfirmed('');
    if (mode === 'forgot') {
      if (!email.includes('@')) { setErr('Enter the email you signed up with.'); return; }
      setBusy(true);
      try {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
        if (error) throw error;
        Alert.alert('Reset link sent', `Check ${email.trim()} (and the spam folder) for a "Reset Password" message. Tap the link in it to choose a new password, then log in here.`);
        reset('login');
      } catch (e: any) {
        setErr(e.message || 'Could not send the reset email. Try again.');
      } finally { setBusy(false); }
      return;
    }
    if (!email.includes('@') || password.length < 6) {
      setErr('Enter a valid email and a password of at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { full_name: fullName, phone } },
        });
        if (error) throw error;
        if (data.session && data.user) {
          // role defaults to USER via the DB trigger; router takes over
        } else {
          Alert.alert('Confirm your email', 'We sent you a confirmation link. Tap it, then log in.');
          reset('login');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        // role routing happens in AuthProvider (incl. superadmin block)
      }
    } catch (e: any) {
      const msg: string = e?.message || '';
      const code: string = e?.code || '';
      if (code === 'email_not_confirmed' || /not confirmed/i.test(msg)) {
        setUnconfirmed(email.trim());
        setErr('This email is signed up but not confirmed yet, so it cannot log in. Tap "Resend email" below, open the message we send you (check the spam folder too) and tap the confirmation link inside.');
      } else if (code === 'invalid_credentials' || /invalid login credentials/i.test(msg)) {
        setErr('Wrong email or password. Check both — or tap "Forgot password?" below to set a new one.');
      } else if (code === 'user_already_exists' || /already (registered|exists)/i.test(msg)) {
        setErr('This email already has an account. Switch to "Log in", or use "Forgot password?" if you cannot remember it.');
      } else {
        setErr(msg || 'Something went wrong. Try again.');
      }
    } finally {
      setBusy(false);
    }
  };

  const resendConfirmation = async () => {
    if (!unconfirmed) return;
    setBusy(true);
    try {
      const { error } = await supabase.auth.resend({ type: 'signup', email: unconfirmed });
      if (error) throw error;
      Alert.alert('Email sent', `A new confirmation link is on its way to ${unconfirmed}. Open it (check spam too), then log in.`);
    } catch (e: any) {
      setErr(e.message || 'Could not resend the email. Try again in a minute.');
    } finally { setBusy(false); }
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
          {mode === 'signup'
            ? 'Create your account (customers)'
            : mode === 'forgot'
              ? 'Reset your password'
              : 'Welcome back — log in to your khata'}
        </Text>

        <View style={styles.card}>
          {mode !== 'forgot' && (
          <View style={styles.tabs}>
            <TouchableOpacity
              style={[styles.tab, mode === 'login' && styles.tabOn]}
              onPress={() => reset('login')}
            >
              <Text style={[styles.tabText, mode === 'login' && styles.tabTextOn]}>Log in</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tab, mode === 'signup' && styles.tabOn]}
              onPress={() => reset('signup')}
            >
              <Text style={[styles.tabText, mode === 'signup' && styles.tabTextOn]}>Sign up</Text>
            </TouchableOpacity>
          </View>
          )}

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
          {mode !== 'forgot' && (
            <>
              <Text style={styles.label}>Password</Text>
              <TextInput style={styles.input} value={password} onChangeText={setPassword}
                placeholder="••••••••" placeholderTextColor="#9aa3b2" secureTextEntry />
            </>
          )}

          {err ? <Text style={styles.err}>{err}</Text> : null}

          {unconfirmed && mode === 'login' && (
            <TouchableOpacity style={[styles.btn, { backgroundColor: '#1c2430' }]} onPress={resendConfirmation} disabled={busy}>
              <Text style={styles.btnText}>Resend email</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity style={[styles.btn, busy && { opacity: 0.6 }]} onPress={submit} disabled={busy}>
            {busy
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.btnText}>
                  {mode === 'login' ? 'Log in' : mode === 'signup' ? 'Create account' : 'Send reset link'}
                </Text>}
          </TouchableOpacity>

          {mode === 'login' && (
            <Text style={styles.link} onPress={() => reset('forgot')}>Forgot password?</Text>
          )}
          {mode === 'forgot' && (
            <Text style={styles.link} onPress={() => reset('login')}>Back to log in</Text>
          )}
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
  link: { textAlign: 'center', color: '#0e7a4f', fontWeight: '700', fontSize: 13.5, marginTop: 14 },
  foot: { textAlign: 'center', color: '#9aa3b2', fontSize: 12.5, marginTop: 16, lineHeight: 18 },
  brandFoot: { textAlign: 'center', color: '#c6cdd8', fontSize: 11, fontWeight: '800', letterSpacing: 0.5, marginTop: 10 },
});
