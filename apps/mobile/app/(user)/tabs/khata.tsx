import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet,
  Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Linking } from 'react-native';
import { supabase } from '../../../src/lib/supabase';
import { rupees } from '../../../src/lib/types';
import type { MyKhata } from '../../../src/lib/types';
import { Watermark } from '../../../src/components/Brand';

export default function UserKhata() {
  const [khatas, setKhatas] = useState<MyKhata[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [phone, setPhone] = useState('');
  const [statement, setStatement] = useState<any | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('my_own_khatas');
    if (error) Alert.alert('Load failed', error.message);
    setKhatas((data as MyKhata[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const join = async () => {
    const p = phone.replace(/\D/g, '').slice(-10);
    if (p.length !== 10) return Alert.alert('Number', 'Enter the 10-digit number you gave at the shop.');
    setBusy(true);
    try {
      const { error } = await supabase.rpc('join_shop_by_phone', { p_phone: p });
      if (error) throw error;
      setJoinOpen(false); setPhone('');
      load();
    } catch (e: any) {
      Alert.alert('Could not join', e.message);
    } finally { setBusy(false); }
  };

  const openStatement = async (cid: string) => {
    const { data, error } = await supabase.rpc('my_khata_statement', { p_customer: cid });
    if (error) return Alert.alert('Load failed', error.message);
    setStatement(data);
  };

  const totalDue = khatas.reduce((s, k) => s + Math.max(k.balance, 0), 0);

  if (loading) return <View style={s.center}><ActivityIndicator size="large" color="#0e7a4f" /></View>;

  return (
    <View style={{ flex: 1, backgroundColor: '#f2f4f8' }}>
      <Watermark size={210} />
      <View style={s.head}>
        <View style={{ flex: 1 }}>
          <Text style={s.h1}>My Khata</Text>
          <Text style={s.sub}>{khatas.length} shop{khatas.length === 1 ? '' : 's'} · {rupees(totalDue)} total due</Text>
        </View>
        <TouchableOpacity style={s.joinBtn} onPress={() => setJoinOpen(true)}>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>＋ Join shop</Text>
        </TouchableOpacity>
      </View>

      {khatas.length === 0 && (
        <View style={s.card}>
          <Text style={{ fontSize: 40, textAlign: 'center' }}>🤝</Text>
          <Text style={s.emptyT}>No khata linked yet</Text>
          <Text style={s.emptyS}>
            Ask your shopkeeper to add your number, then tap "＋ Join shop" and enter it — your live bill appears here.
          </Text>
        </View>
      )}

      <ScrollView contentContainerStyle={{ padding: 14, paddingTop: 8 }}>
        {khatas.map((k) => (
          <TouchableOpacity key={k.customer_id} style={s.row} onPress={() => openStatement(k.customer_id)}>
            <View style={s.avatar}><Text style={s.avatarT}>{k.shop_name.slice(0, 1).toUpperCase()}</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={s.rowT}>{k.shop_name}</Text>
              <Text style={s.rowS}>{k.last_activity ? 'updated ' + fmtAgo(k.last_activity) : 'no activity yet'}</Text>
            </View>
            <Text style={[s.rowA, { color: k.balance > 0.004 ? '#d9364a' : '#0e7a4f' }]}>{rupees(Math.max(k.balance, 0))}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* join modal */}
      <Modal visible={joinOpen} transparent animationType="slide" onRequestClose={() => setJoinOpen(false)}>
        <View style={s.modalWrap}>
          <View style={s.modal}>
            <Text style={s.mTitle}>🤝 Join a shop's khata</Text>
            <Text style={s.mut}>
              Enter the mobile number you gave at the shop. The shopkeeper must have added you first.
            </Text>
            <Text style={s.label}>Your number</Text>
            <TextInput style={s.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad"
              placeholder="9876543210" placeholderTextColor="#9aa3b2" />
            <TouchableOpacity style={[s.btn, busy && { opacity: 0.6 }]} onPress={join} disabled={busy}>
              <Text style={s.btnT}>{busy ? 'Joining…' : 'Find my khata'}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setJoinOpen(false)} style={{ marginTop: 10, alignItems: 'center' }}>
              <Text style={{ color: '#6b7686', fontWeight: '600' }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* statement modal */}
      <Modal visible={!!statement} transparent animationType="slide" onRequestClose={() => setStatement(null)}>
        <View style={s.modalWrap}>
          <View style={s.modal}>
            {statement && (
              <ScrollView>
                <Text style={s.mTitle}>{statement.shop?.name ?? 'Khata'}</Text>
                <Text style={s.mut}>
                  Balance: <Text style={{ color: '#d9364a', fontWeight: '800' }}>{rupees(statement.balance)}</Text>
                  {statement.shop?.upi_id ? `  ·  UPI: ${statement.shop.upi_id}` : ''}
                </Text>
                {statement.shop?.upi_id && statement.balance > 0 && (
                  <TouchableOpacity style={[s.btn, { backgroundColor: '#1faa53' }]}
                    onPress={() => Linking.openURL(`upi://pay?pa=${statement.shop.upi_id}&pn=${encodeURIComponent(statement.shop.name)}&am=${statement.balance}&cu=INR`)}>
                    <Text style={s.btnT}>Pay {rupees(statement.balance)} via UPI</Text>
                  </TouchableOpacity>
                )}
                <View style={{ marginTop: 12 }}>
                  {(statement.entries ?? []).map((e: any, i: number) => (
                    <View key={i} style={s.ent}>
                      <View style={{ flex: 1 }}>
                        <Text style={s.entT}>
                          {e.kind === 'bill' ? '🧾 Purchase' : '💰 Payment'}
                        </Text>
                        <Text style={s.entS}>{fmtAgo(e.at)}</Text>
                        {e.kind === 'bill' && (
                          <Text style={s.entItems} numberOfLines={2}>
                            {(e.items ?? []).map((it: any) => `${it.name}×${it.qty}`).join(', ')}
                          </Text>
                        )}
                      </View>
                      <Text style={[s.entA, { color: e.kind === 'bill' ? '#1c2430' : '#0e7a4f' }]}>
                        {e.kind === 'bill' ? '' : '−'}{rupees(Number(e.amount))}
                      </Text>
                    </View>
                  ))}
                  {(statement.entries ?? []).length === 0 && <Text style={s.emptyS}>No entries yet.</Text>}
                </View>
                <TouchableOpacity onPress={() => setStatement(null)} style={{ marginTop: 12, alignItems: 'center', paddingBottom: 12 }}>
                  <Text style={{ color: '#6b7686', fontWeight: '700' }}>Close</Text>
                </TouchableOpacity>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

function fmtAgo(iso: string): string {
  const d = new Date(iso);
  const diff = Date.now() - d.getTime();
  if (diff < 3600000) return Math.max(1, Math.round(diff / 60000)) + ' min ago';
  if (diff < 86400000) return Math.round(diff / 3600000) + 'h ago';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', padding: 14, paddingBottom: 8, gap: 10 },
  h1: { fontSize: 22, fontWeight: '800', color: '#1c2430' },
  sub: { color: '#6b7686', fontSize: 12.5, marginTop: 1 },
  joinBtn: { backgroundColor: '#0e7a4f', borderRadius: 11, paddingHorizontal: 13, paddingVertical: 10 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 22, borderWidth: 1, borderColor: '#e5e9f0', margin: 14 },
  emptyT: { textAlign: 'center', fontWeight: '800', fontSize: 16, color: '#1c2430', marginTop: 6 },
  emptyS: { textAlign: 'center', color: '#6b7686', fontSize: 13.5, lineHeight: 20, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 13, padding: 13, marginBottom: 8, borderWidth: 1, borderColor: '#e5e9f0' },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#e2f4ec', alignItems: 'center', justifyContent: 'center' },
  avatarT: { color: '#0b5c3d', fontWeight: '800' },
  rowT: { fontWeight: '700', fontSize: 15, color: '#1c2430' },
  rowS: { color: '#6b7686', fontSize: 12.5, marginTop: 1 },
  rowA: { fontWeight: '800', fontSize: 15 },
  modalWrap: { flex: 1, backgroundColor: 'rgba(15,23,36,0.5)', justifyContent: 'flex-end' },
  modal: { backgroundColor: '#fff', borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 18, paddingBottom: 30, maxHeight: '88%' },
  mTitle: { fontSize: 17, fontWeight: '800', color: '#1c2430', marginBottom: 2 },
  mut: { color: '#6b7686', fontSize: 13.5 },
  label: { fontSize: 12.5, fontWeight: '700', color: '#6b7686', marginTop: 12, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: '#cfd6e0', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, fontSize: 15.5, color: '#1c2430' },
  btn: { backgroundColor: '#0e7a4f', borderRadius: 12, paddingVertical: 13, alignItems: 'center', marginTop: 14 },
  btnT: { color: '#fff', fontWeight: '800', fontSize: 15 },
  ent: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#f0f2f6' },
  entT: { fontWeight: '700', fontSize: 14, color: '#1c2430' },
  entS: { color: '#9aa3b2', fontSize: 11.5, marginTop: 1 },
  entItems: { color: '#6b7686', fontSize: 12, marginTop: 2 },
  entA: { fontWeight: '800', fontSize: 14.5 },
});
