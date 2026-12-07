import { useEffect, useState, useCallback } from 'react';
import {
  ActivityIndicator, Alert, FlatList, Modal, Pressable, RefreshControl,
  StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { supabase } from '../../../src/lib/supabase';
import { useAuth } from '../../../src/lib/auth';
import { rupees } from '../../../src/lib/types';
import { Watermark } from '../../../src/components/Brand';
import type { KhataRow, Shop } from '../../../src/lib/types';

export default function OwnerHome() {
  const { profile, signOut } = useAuth();
  const [shop, setShop] = useState<Shop | null>(null);
  const [rows, setRows] = useState<KhataRow[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<'all' | 'due' | 'clear'>('all');
  const [addOpen, setAddOpen] = useState(false);
  const [ncName, setNcName] = useState('');
  const [ncPhone, setNcPhone] = useState('');
  const [payFor, setPayFor] = useState<KhataRow | null>(null);
  const [payAmt, setPayAmt] = useState('');
  const [payMethod, setPayMethod] = useState<'cash' | 'upi' | 'other'>('cash');

  const load = useCallback(async () => {
    try {
      const [{ data: s }, { data: kr }, { data: st }] = await Promise.all([
        supabase.from('shops').select('*').eq('owner_id', profile!.id).single(),
        supabase.rpc('my_khatas'),
        supabase.rpc('my_shop_stats'),
      ]);
      if (s) setShop(s as Shop);
      if (kr) setRows(kr as KhataRow[]);
      if (st) setStats(st);
    } catch (e: any) {
      Alert.alert('Load failed', e.message);
    } finally {
      setLoading(false);
    }
  }, [profile?.id]);

  useEffect(() => { load(); }, [load]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const addCustomer = async () => {
    if (!ncName.trim()) return Alert.alert('Name required', 'Enter the customer name.');
    const phone = ncPhone.replace(/\D/g, '').slice(-10);
    if (ncPhone.trim() && phone.length !== 10)
      return Alert.alert('Invalid number', 'Enter a 10-digit number or leave it empty.');
    setBusy(true);
    try {
      const { error } = await supabase.from('customers').insert({
        shop_id: profile!.shop_id, display_name: ncName.trim(), phone,
      });
      if (error) throw error;
      setAddOpen(false); setNcName(''); setNcPhone('');
      load();
    } catch (e: any) { Alert.alert('Could not add', e.message); }
    finally { setBusy(false); }
  };

  const savePayment = async () => {
    if (!payFor) return;
    const amt = Number(payAmt);
    if (!amt || amt <= 0) return Alert.alert('Amount', 'Enter the amount received.');
    setBusy(true);
    try {
      const { error } = await supabase.rpc('record_payment', {
        p_customer_id: payFor.customer_id, p_amount: amt, p_method: payMethod, p_note: '',
      });
      if (error) throw error;
      setPayFor(null); setPayAmt('');
      load();
    } catch (e: any) { Alert.alert('Could not save', e.message); }
    finally { setBusy(false); }
  };

  const shown = rows
    .filter((r) => !q || r.display_name.toLowerCase().includes(q.toLowerCase()) || r.phone.includes(q))
    .filter((r) => filter === 'all' || (filter === 'due' ? r.balance > 0.004 : r.balance <= 0.004))
    .sort((a, b) => b.balance - a.balance);

  const totalDue = rows.reduce((s, r) => s + Math.max(r.balance, 0), 0);

  if (loading) return <View style={s.center}><ActivityIndicator size="large" color="#0e7a4f" /></View>;

  if (shop && shop.status !== 'ACTIVE') {
    return (
      <View style={[s.center, { padding: 28 }]}>
        <Text style={{ fontSize: 46 }}>⏸️</Text>
        <Text style={s.big}>Shop {shop.status.toLowerCase()}</Text>
        <Text style={s.mut}>Billing is paused. Contact the platform admin (superadmin) to re-activate your shop.</Text>
        <TouchableOpacity onPress={signOut} style={s.outBtn}><Text style={s.outTxt}>Log out</Text></TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#f2f4f8' }}>
      <Watermark size={210} />
      <View style={s.head}>
        <View style={{ flex: 1 }}>
          <Text style={s.h1}>{shop?.name ?? 'My Shop'}</Text>
          <Text style={s.sub}>{rows.length} customers · {rupees(totalDue)} to collect</Text>
        </View>
        <TouchableOpacity onPress={() => router.push('/(owner)/settings')} style={s.iconBtn}>
          <Text style={{ fontSize: 18 }}>⚙️</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={signOut} style={s.iconBtn}>
          <Text style={{ fontSize: 18 }}>🔒</Text>
        </TouchableOpacity>
      </View>

      <View style={s.statRow}>
        <View style={s.statCard}><Text style={s.statK}>GIVEN TODAY</Text><Text style={[s.statV, { color: '#d9364a' }]}>{rupees(stats?.given_today ?? 0)}</Text></View>
        <View style={s.statCard}><Text style={s.statK}>RECEIVED TODAY</Text><Text style={[s.statV, { color: '#0e7a4f' }]}>{rupees(stats?.received_today ?? 0)}</Text></View>
        {stats?.low_stock > 0 && (
          <View style={[s.statCard, { borderColor: '#ecd9b0', backgroundColor: '#fdf3dd' }]}>
            <Text style={[s.statK, { color: '#9a6b00' }]}>LOW STOCK</Text>
            <Text style={[s.statV, { color: '#9a6b00' }]}>{stats.low_stock} items</Text>
          </View>
        )}
      </View>

      <View style={{ paddingHorizontal: 14 }}>
        <TextInput style={s.search} placeholder="🔍 Search name or number" placeholderTextColor="#9aa3b2"
          value={q} onChangeText={setQ} />
        <View style={s.chips}>
          {(['all', 'due', 'clear'] as const).map((f) => (
            <Pressable key={f} style={[s.chip, filter === f && s.chipOn]} onPress={() => setFilter(f)}>
              <Text style={[s.chipT, filter === f && s.chipTOn]}>{f === 'all' ? 'All' : f === 'due' ? 'With dues' : 'Cleared'}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <FlatList
        data={shown}
        keyExtractor={(r) => r.customer_id}
        contentContainerStyle={{ padding: 14, paddingTop: 8 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor="#0e7a4f" />}
        ListEmptyComponent={
          <Text style={s.empty}>No customers yet.{"\n"}Tap ＋ to add your first khata.</Text>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={s.row}
            onPress={() => router.push({ pathname: '/(owner)/bill', params: { cid: item.customer_id, name: item.display_name } })}
          >
            <View style={s.avatar}>
              <Text style={s.avatarT}>{item.display_name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.rowT}>{item.display_name}</Text>
              <Text style={s.rowS}>{item.phone ? '📱 ' + item.phone : 'no number'}</Text>
            </View>
            <Text style={[s.rowA, { color: item.balance > 0.004 ? '#d9364a' : '#0e7a4f' }]}>
              {rupees(Math.max(item.balance, 0))}
            </Text>
          </TouchableOpacity>
        )}
      />

      <View style={s.fabs}>
        <TouchableOpacity style={[s.fab, { backgroundColor: '#fff', borderColor: '#0e7a4f', borderWidth: 1.5 }]}
          onPress={() => setPayFor(rows.find((r) => r.balance > 0.004) ?? null)}>
          <Text style={{ fontSize: 20 }}>💰</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.fab} onPress={() => setAddOpen(true)}>
          <Text style={{ fontSize: 22, color: '#fff' }}>＋</Text>
        </TouchableOpacity>
      </View>

      {/* add customer */}
      <Modal visible={addOpen} transparent animationType="slide" onRequestClose={() => setAddOpen(false)}>
        <View style={s.modalWrap}>
          <View style={s.modal}>
            <Text style={s.mTitle}>＋ Add customer</Text>
            <Text style={s.label}>Name</Text>
            <TextInput style={s.input} value={ncName} onChangeText={setNcName} placeholder="e.g. Rahul Kumar" placeholderTextColor="#9aa3b2" />
            <Text style={s.label}>WhatsApp number</Text>
            <TextInput style={s.input} value={ncPhone} onChangeText={setNcPhone} placeholder="10 digits" placeholderTextColor="#9aa3b2" keyboardType="phone-pad" />
            <TouchableOpacity style={[s.btn, busy && { opacity: 0.6 }]} onPress={addCustomer} disabled={busy}>
              <Text style={s.btnT}>{busy ? 'Saving…' : 'Save customer'}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setAddOpen(false)} style={{ marginTop: 8, alignItems: 'center' }}>
              <Text style={{ color: '#6b7686', fontWeight: '600' }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* payment picker/entry */}
      <Modal visible={!!payFor} transparent animationType="slide" onRequestClose={() => setPayFor(null)}>
        <View style={s.modalWrap}>
          <View style={s.modal}>
            <Text style={s.mTitle}>💰 Payment received</Text>
            {payFor ? (
              <>
                <Text style={s.mut}>from {payFor.display_name} · due {rupees(payFor.balance)}</Text>
                <Text style={s.label}>Amount</Text>
                <TextInput style={s.input} value={payAmt} onChangeText={setPayAmt} keyboardType="decimal-pad"
                  placeholder={String(payFor.balance)} placeholderTextColor="#9aa3b2" />
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                  {(['cash', 'upi', 'other'] as const).map((m) => (
                    <Pressable key={m} style={[s.chip, payMethod === m && s.chipOn]} onPress={() => setPayMethod(m)}>
                      <Text style={[s.chipT, payMethod === m && s.chipTOn]}>{m.toUpperCase()}</Text>
                    </Pressable>
                  ))}
                </View>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                  <Pressable style={[s.chip, { flex: 1, justifyContent: 'center', alignItems: 'center' }]} onPress={() => setPayAmt(String(payFor.balance))}>
                    <Text style={s.chipT}>Full</Text>
                  </Pressable>
                  <Pressable style={[s.chip, { flex: 1, justifyContent: 'center', alignItems: 'center' }]} onPress={() => setPayAmt(String(Math.round(payFor.balance / 2)))}>
                    <Text style={s.chipT}>Half</Text>
                  </Pressable>
                </View>
                <TouchableOpacity style={[s.btn, busy && { opacity: 0.6 }]} onPress={savePayment} disabled={busy}>
                  <Text style={s.btnT}>{busy ? 'Saving…' : 'Save payment'}</Text>
                </TouchableOpacity>
              </>
            ) : (
              <FlatList
                data={rows.filter((r) => r.balance > 0.004)}
                keyExtractor={(r) => r.customer_id}
                style={{ marginTop: 8 }}
                renderItem={({ item }) => (
                  <TouchableOpacity style={s.row} onPress={() => { setPayFor(item); setPayAmt(String(item.balance)); }}>
                    <View style={{ flex: 1 }}><Text style={s.rowT}>{item.display_name}</Text></View>
                    <Text style={[s.rowA, { color: '#d9364a' }]}>{rupees(item.balance)}</Text>
                  </TouchableOpacity>
                )}
              />
            )}
            <TouchableOpacity onPress={() => setPayFor(null)} style={{ marginTop: 8, alignItems: 'center' }}>
              <Text style={{ color: '#6b7686', fontWeight: '600' }}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f2f4f8' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, paddingBottom: 8 },
  h1: { fontSize: 21, fontWeight: '800', color: '#1c2430' },
  sub: { color: '#6b7686', fontSize: 12.5, marginTop: 1 },
  iconBtn: { width: 38, height: 38, borderRadius: 11, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#e5e9f0' },
  statRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, marginBottom: 8 },
  statCard: { flex: 1, backgroundColor: '#fff', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#e5e9f0' },
  statK: { fontSize: 10, fontWeight: '800', color: '#6b7686', letterSpacing: 0.4 },
  statV: { fontSize: 17, fontWeight: '800', marginTop: 3 },
  search: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#e5e9f0', borderRadius: 11, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: '#1c2430' },
  chips: { flexDirection: 'row', gap: 6, marginTop: 8, marginBottom: 4 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1.5, borderColor: '#cfd6e0', backgroundColor: '#fff' },
  chipOn: { borderColor: '#0e7a4f', backgroundColor: '#e2f4ec' },
  chipT: { fontSize: 12.5, fontWeight: '700', color: '#6b7686' },
  chipTOn: { color: '#0b5c3d' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 13, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#e5e9f0' },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#e2f4ec', alignItems: 'center', justifyContent: 'center' },
  avatarT: { color: '#0b5c3d', fontWeight: '800', fontSize: 13 },
  rowT: { fontWeight: '700', fontSize: 15, color: '#1c2430' },
  rowS: { color: '#6b7686', fontSize: 12.5, marginTop: 1 },
  rowA: { fontWeight: '800', fontSize: 15 },
  empty: { textAlign: 'center', color: '#8b95a5', marginTop: 40, lineHeight: 21 },
  fabs: { position: 'absolute', right: 16, bottom: 74, flexDirection: 'column', gap: 10 },
  fab: { width: 54, height: 54, borderRadius: 27, backgroundColor: '#0e7a4f', alignItems: 'center', justifyContent: 'center', elevation: 4, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  modalWrap: { flex: 1, backgroundColor: 'rgba(15,23,36,0.5)', justifyContent: 'flex-end' },
  modal: { backgroundColor: '#fff', borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 18, paddingBottom: 34 },
  mTitle: { fontSize: 17, fontWeight: '800', color: '#1c2430', marginBottom: 4 },
  label: { fontSize: 12.5, fontWeight: '700', color: '#6b7686', marginTop: 10, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: '#cfd6e0', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, fontSize: 15.5, color: '#1c2430' },
  btn: { backgroundColor: '#0e7a4f', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 16 },
  btnT: { color: '#fff', fontWeight: '800', fontSize: 15 },
  big: { fontSize: 20, fontWeight: '800', color: '#1c2430', marginTop: 6 },
  mut: { color: '#6b7686', textAlign: 'center', marginTop: 6, lineHeight: 21 },
  outBtn: { marginTop: 20, paddingHorizontal: 22, paddingVertical: 11, borderRadius: 11, backgroundColor: '#eef1f5' },
  outTxt: { fontWeight: '700', color: '#1c2430' },
});
