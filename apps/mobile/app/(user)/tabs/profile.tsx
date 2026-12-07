import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { supabase } from '../../../src/lib/supabase';
import { useAuth } from '../../../src/lib/auth';

export default function UserProfile() {
  const { profile, signOut, refreshProfile } = useAuth();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setFullName(profile?.full_name ?? '');
    setPhone(profile?.phone ?? '');
  }, [profile?.id]);

  const save = async () => {
    setBusy(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ full_name: fullName.trim(), phone: phone.replace(/\D/g, '').slice(-10) })
        .eq('id', profile!.id);
      if (error) throw error;
      await refreshProfile();
      Alert.alert('Saved ✓');
    } catch (e: any) { Alert.alert('Could not save', e.message); }
    finally { setBusy(false); }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f2f4f8' }} contentContainerStyle={{ padding: 14 }}>
      <Text style={s.h1}>👤 Profile</Text>
      <View style={s.card}>
        <Text style={s.label}>Full name</Text>
        <TextInput style={s.input} value={fullName} onChangeText={setFullName} />
        <Text style={s.label}>Phone (used to join shop khatas)</Text>
        <TextInput style={s.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <TouchableOpacity style={[s.btn, busy && { opacity: 0.6 }]} onPress={save} disabled={busy}>
          <Text style={s.btnT}>{busy ? 'Saving…' : 'Save'}</Text>
        </TouchableOpacity>
      </View>
      <View style={s.card}>
        <Text style={s.cardT}>Account</Text>
        <Text style={s.mut}>Role: {profile?.role}</Text>
        <TouchableOpacity style={[s.btn, { backgroundColor: '#eef1f5' }]} onPress={signOut}>
          <Text style={[s.btnT, { color: '#1c2430' }]}>Log out</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  h1: { fontSize: 22, fontWeight: '800', color: '#1c2430', marginBottom: 12 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 15, borderWidth: 1, borderColor: '#e5e9f0', marginBottom: 12 },
  cardT: { fontWeight: '800', fontSize: 15, color: '#1c2430', marginBottom: 8 },
  label: { fontSize: 12.5, fontWeight: '700', color: '#6b7686', marginTop: 10, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: '#cfd6e0', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, fontSize: 15.5, color: '#1c2430' },
  btn: { backgroundColor: '#0e7a4f', borderRadius: 12, paddingVertical: 13, alignItems: 'center', marginTop: 14 },
  btnT: { color: '#fff', fontWeight: '800', fontSize: 15 },
  mut: { color: '#6b7686', fontSize: 13.5, marginBottom: 4 },
});
