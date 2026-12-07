import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, Linking, Pressable, RefreshControl,
  Share, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { supabase } from '../../../src/lib/supabase';
import { rupees } from '../../../src/lib/types';
import type { KhataRow, Shop } from '../../../src/lib/types';
import { useAuth } from '../../../src/lib/auth';

type Filter = 'all' | 'under' | 'over' | 'week';

export default function RemindScreen() {
  const { profile } = useAuth();
  const [shop, setShop] = useState<Shop | null>(null);
  const [rows, setRows] = useState<KhataRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>('all');
  const [amt, setAmt] = useState('');
  const [sel, setSel] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    const [{ data: s }, { data: kr }] = await Promise.all([
      supabase.from('shops').select('*').eq('owner_id', profile!.id).single(),
      supabase.rpc('my_khatas'),
    ]);
    if (s) setShop(s as Shop);
    setRows(((kr as KhataRow[]) ?? []).filter((r) => r.balance > 0.004).sort((a, b) => b.balance - a.balance));
    setLoading(false);
  }, [profile?.id]);

  useEffect(() => { load(); }, [load]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const filtered = rows.filter((r) => {
    if (filter === 'under') return r.balance < (Number(amt) || 0);
    if (filter === 'over') return r.balance >= (Number(amt) || 0);
    if (filter === 'week') {
      if (!r.last_activity) return true;
      return Date.now() - new Date(r.last_activity).getTime() > 7 * 86400000;
    }
    return true;
  });

  const toggle = (id: string) =>
    setSel((prev) => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  const selTotal = filtered.filter((r) => sel.has(r.customer_id)).reduce((s, r) => s + r.balance, 0);

  const billText = (r: KhataRow) =>
    `${shop?.name ?? 'Your shop'} — Khata reminder\n\nHi ${r.display_name.split(/\s+/)[0]}, ` +
    `your pending khata is ₹${r.balance}.\n` +
    (shop?.upi_id ? `Pay via UPI: ${shop.upi_id}\n` : '') +
    `\nThank you! 🙏`;

  const sendWa = async (r: KhataRow) => {
    const num = r.phone.replace(/\D/g, '');
    if (num.length !== 10) return Alert.alert('No number', `${r.display_name} has no WhatsApp number saved.`);
    const url = `https://wa.me/91${num}?text=${encodeURIComponent(billText(r))}`;
    try {
      await Linking.openURL(url);
      await supabase.from('customers').update({ last_reminded: new Date().toISOString() }).eq('id', r.customer_id);
      load();
    } catch {
      Share.share({ message: billText(r) }); // fallback: native share sheet
    }
  };

  const sendSelectedOneByOne = async () => {
    const list = filtered.filter((r) => sel.has(r.customer_id));
    if (!list.length) return Alert.alert('Nothing selected', 'Tick the customers to remind.');
    Alert.alert(
      `Remind ${list.length} customer${list.length > 1 ? 's' : ''}?`,
      'WhatsApp opens each chat one by one — press Send, come back, tap Next.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Start', onPress: () => sendWa(list[0]) },
      ]
    );
  };

  const exportCsv = async () => {
    const list = filtered.filter((r) => sel.has(r.customer_id));
    if (!list.length) return Alert.alert('Nothing selected', 'Tick customers first (or Select all).');
    const csv = ['Phone,Name,TotalDue,Message']
      .concat(list.map((r) => `"91${r.phone}","${r.display_name}","${r.balance}","${billText(r).replace(/"/g, '""').replace(/\n/g, ' ')}"`))
      .join('\n');
    try {
      await Share.share({ title: 'reminders.csv', message: csv });
    } catch {}
  };

  if (loading) return <View style={s.center}><ActivityIndicator size="large" color="#0e7a4f" /></View>;

  return (
    <View style={{ flex: 1, backgroundColor: '#f2f4f8' }}>
      <View style={s.head}>
        <Text style={s.h1}>📲 Reminders</Text>
        <Text style={s.sub}>{sel.size} selected · {rupees(selTotal)}</Text>
      </View>

      <View style={{ paddingHorizontal: 14 }}>
        <View style={s.chips}>
          {([['all', 'All with dues'], ['under', 'Below ₹…'], ['over', 'Above ₹…'], ['week', 'Quiet 7+ days']] as const).map(
            ([f, label]) => (
              <Pressable key={f} style={[s.chip, filter === f && s.chipOn]} onPress={() => { setFilter(f as Filter); setSel(new Set()); }}>
                <Text style={[s.chipT, filter === f && s.chipTOn]}>{label}</Text>
              </Pressable>
            )
          )}
        </View>
        {(filter === 'under' || filter === 'over') && (
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
            <TextInput style={[s.amtInput]} placeholder={filter === 'under' ? 'e.g. 50 (below ₹50)' : 'e.g. 500 (₹500 and up)'}
              placeholderTextColor="#9aa3b2" keyboardType="decimal-pad" value={amt} onChangeText={setAmt} />
          </View>
        )}
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
          <Pressable style={[s.chip, { flex: 1, alignItems: 'center' }]}
            onPress={() => setSel(new Set(filtered.map((r) => r.customer_id)))}>
            <Text style={s.chipT}>Select all</Text>
          </Pressable>
          <Pressable style={[s.chip, { flex: 1, alignItems: 'center' }]} onPress={() => setSel(new Set())}>
            <Text style={s.chipT}>Clear</Text>
          </Pressable>
        </View>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(r) => r.customer_id}
        contentContainerStyle={{ padding: 14, paddingTop: 6 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor="#0e7a4f" />}
        ListEmptyComponent={<Text style={s.empty}>Nobody matches this filter 🎉</Text>}
        renderItem={({ item: r }) => {
          const on = sel.has(r.customer_id);
          return (
            <View style={[s.row, on && { backgroundColor: '#e2f4ec', borderColor: '#0e7a4f' }]}>
              <Pressable onPress={() => toggle(r.customer_id)} style={s.tick}>
                <Text style={{ color: on ? '#0b5c3d' : '#9aa3b2', fontSize: 17 }}>{on ? '☑' : '☐'}</Text>
              </Pressable>
              <Pressable style={{ flex: 1 }} onPress={() => toggle(r.customer_id)}>
                <Text style={s.rowT}>{r.display_name}</Text>
                <Text style={s.rowS}>{r.phone ? '📱 ' + r.phone : '⚠️ no number'}</Text>
              </Pressable>
              <Text style={[s.rowA, { color: '#d9364a' }]}>{rupees(r.balance)}</Text>
              <TouchableOpacity style={[s.waBtn, !r.phone && { backgroundColor: '#eef1f5' }]}
                onPress={() => (r.phone ? sendWa(r) : Alert.alert('No number', 'Add a WhatsApp number first.'))}>
                <Text style={{ fontSize: 16 }}>📲</Text>
              </TouchableOpacity>
            </View>
          );
        }}
      />

      <View style={s.bottomBar}>
        <TouchableOpacity style={[s.btn, { backgroundColor: '#1faa53' }]} onPress={sendSelectedOneByOne}>
          <Text style={s.btnT}>📲 Send one-by-one</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[s.btn, { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#0e7a4f' }]} onPress={exportCsv}>
          <Text style={[s.btnT, { color: '#0b5c3d' }]}>⬇ CSV</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  head: { padding: 14, paddingBottom: 6 },
  h1: { fontSize: 21, fontWeight: '800', color: '#1c2430' },
  sub: { color: '#6b7686', fontSize: 12.5, marginTop: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1.5, borderColor: '#cfd6e0', backgroundColor: '#fff' },
  chipOn: { borderColor: '#0e7a4f', backgroundColor: '#e2f4ec' },
  chipT: { fontSize: 12.5, fontWeight: '700', color: '#6b7686' },
  chipTOn: { color: '#0b5c3d' },
  amtInput: { flex: 1, backgroundColor: '#fff', borderWidth: 1, borderColor: '#cfd6e0', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14.5, color: '#1c2430' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', borderRadius: 13, padding: 11, marginBottom: 8, borderWidth: 1.5, borderColor: '#e5e9f0' },
  tick: { width: 30, alignItems: 'center' },
  rowT: { fontWeight: '700', fontSize: 14.5, color: '#1c2430' },
  rowS: { color: '#6b7686', fontSize: 12, marginTop: 1 },
  rowA: { fontWeight: '800', fontSize: 14.5 },
  waBtn: { width: 38, height: 38, borderRadius: 11, backgroundColor: '#1faa53', alignItems: 'center', justifyContent: 'center' },
  empty: { textAlign: 'center', color: '#8b95a5', marginTop: 30, lineHeight: 21 },
  bottomBar: { flexDirection: 'row', gap: 8, padding: 14, paddingBottom: 18, backgroundColor: '#fff', borderTopWidth: 1, borderColor: '#e5e9f0' },
  btn: { flex: 1, borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  btnT: { fontWeight: '800', fontSize: 14.5, color: '#fff' },
});
