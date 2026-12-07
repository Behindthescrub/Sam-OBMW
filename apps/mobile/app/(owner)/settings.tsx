import { useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { router } from 'expo-router';
import { supabase } from '../../src/lib/supabase';
import { useAuth } from '../../src/lib/auth';
import { rupees } from '../../src/lib/types';
import type { Shop } from '../../src/lib/types';

export default function OwnerSettings() {
  const { profile, signOut, refreshProfile } = useAuth();
  const [shop, setShop] = useState<Shop | null>(null);
  const [name, setName] = useState('');
  const [upi, setUpi] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.from('shops').select('*').eq('owner_id', profile!.id).single();
      if (error || !data) {
        Alert.alert('No shop', 'Your shop has not been created yet. Ask the admin to set up your shop.');
      } else {
        setShop(data as Shop);
        setName(data.name); setUpi(data.upi_id); setPhone(data.phone); setAddress(data.address);
      }
      setLoading(false);
    })();
  }, [profile?.id]);

  const save = async () => {
    if (!name.trim()) return Alert.alert('Name required', 'Shop name cannot be empty.');
    setBusy(true);
    try {
      const { error } = await supabase
        .from('shops')
        .update({ name: name.trim(), upi_id: upi.trim(), phone: phone.replace(/\D/g, '').slice(-10), address: address.trim() })
        .eq('id', shop!.id);
      if (error) throw error;
      Alert.alert('Saved ✓', 'Shop details updated.');
      refreshProfile();
    } catch (e: any) { Alert.alert('Could not save', e.message); }
    finally { setBusy(false); }
  };

  if (loading) return <View style={s.center}><ActivityIndicator size="large" color="#0e7a4f" /></View>;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f2f4f8' }} contentContainerStyle={{ padding: 14 }}>
      <View style={s.headRow}>
        <TouchableOpacity onPress={() => router.back()} style={s.back}><Text style={{ color: '#0b5c3d', fontWeight: '800', fontSize: 18 }}>←</Text></TouchableOpacity>
        <Text style={s.h1}>⚙️ Shop settings</Text>
      </View>

      <View style={s.card}>
        <Text style={s.label}>Shop name</Text>
        <TextInput style={s.input} value={name} onChangeText={setName} />
        <Text style={s.label}>UPI ID (shown on reminders)</Text>
        <TextInput style={s.input} value={upi} onChangeText={setUpi} placeholder="shop@upi" placeholderTextColor="#9aa3b2" autoCapitalize="none" />
        <Text style={s.label}>Shop phone</Text>
        <TextInput style={s.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <Text style={s.label}>Address</Text>
        <TextInput style={s.input} value={address} onChangeText={setAddress} multiline />
        <Text style={s.status}>Status: {shop?.status ?? '—'} (changed by admin only)</Text>
        <TouchableOpacity style={[s.btn, busy && { opacity: 0.6 }]} onPress={save} disabled={busy}>
          <Text style={s.btnT}>{busy ? 'Saving…' : 'Save changes'}</Text>
        </TouchableOpacity>
      </View>

      <View style={s.card}>
        <Text style={s.cardT}>👤 Account</Text>
        <Text style={s.mut}>Signed in as {profile?.full_name || profile?.id.slice(0, 8)} · role OWNER</Text>
        <TouchableOpacity style={[s.btn, { backgroundColor: '#eef1f5' }]} onPress={signOut}>
          <Text style={[s.btnT, { color: '#1c2430' }]}>Log out</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  back: { width: 38, height: 38, borderRadius: 11, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#e5e9f0' },
  h1: { fontSize: 21, fontWeight: '800', color: '#1c2430' },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 15, borderWidth: 1, borderColor: '#e5e9f0', marginBottom: 12 },
  cardT: { fontWeight: '800', fontSize: 15, color: '#1c2430', marginBottom: 8 },
  label: { fontSize: 12.5, fontWeight: '700', color: '#6b7686', marginTop: 10, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: '#cfd6e0', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, fontSize: 15.5, color: '#1c2430' },
  status: { color: '#9a6b00', backgroundColor: '#fdf3dd', borderRadius: 8, padding: 8, fontSize: 12.5, marginTop: 12, overflow: 'hidden' },
  btn: { backgroundColor: '#0e7a4f', borderRadius: 12, paddingVertical: 13, alignItems: 'center', marginTop: 14 },
  btnT: { color: '#fff', fontWeight: '800', fontSize: 15 },
  mut: { color: '#6b7686', fontSize: 13.5, marginBottom: 4 },
});
