import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { supabase } from '../../../src/lib/supabase';
import { rupees } from '../../../src/lib/types';
import type { Bill, KhataRow } from '../../../src/lib/types';

type Range = 'today' | 'month' | 'all';

export default function ReportsScreen() {
  const [range, setRange] = useState<Range>('month');
  const [bills, setBills] = useState<Bill[]>([]);
  const [rows, setRows] = useState<KhataRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('bills')
      .select('*')
      .eq('is_void', false)
      .order('created_at', { ascending: false })
      .limit(500);
    setBills((data as Bill[]) ?? []);
    const { data: kr } = await supabase.rpc('my_khatas');
    setRows(((kr as KhataRow[]) ?? []).filter((r) => r.balance > 0.004).sort((a, b) => b.balance - a.balance));
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const now = new Date();
  const inRange = (iso: string) => {
    const d = new Date(iso);
    if (range === 'today') return d.toDateString() === now.toDateString();
    if (range === 'month') return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    return true;
  };
  const rb = bills.filter((b) => inRange(b.created_at));
  const given = rb.reduce((s, b) => s + Number(b.total), 0);
  const avg = rb.length ? given / rb.length : 0;

  // top items
  const agg: Record<string, { qty: number; amt: number }> = {};
  rb.forEach((b) =>
    (b.items ?? []).forEach((i) => {
      agg[i.name] = agg[i.name] ?? { qty: 0, amt: 0 };
      agg[i.name].qty += i.qty;
      agg[i.name].amt += i.price * i.qty;
    })
  );
  const top = Object.entries(agg).sort((a, b) => b[1].amt - a[1].amt).slice(0, 7);
  const maxAmt = top.length ? top[0][1].amt : 1;

  if (loading) return <View style={s.center}><ActivityIndicator size="large" color="#0e7a4f" /></View>;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f2f4f8' }} contentContainerStyle={{ padding: 14 }}>
      <Text style={s.h1}>📊 Reports</Text>
      <View style={s.chips}>
        {([['today', 'Today'], ['month', 'This month'], ['all', 'All time']] as const).map(([r, label]) => (
          <Pressable key={r} style={[s.chip, range === r && s.chipOn]} onPress={() => setRange(r as Range)}>
            <Text style={[s.chipT, range === r && s.chipTOn]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      <View style={s.statRow}>
        <View style={s.statCard}><Text style={s.statK}>UDHAAR GIVEN</Text><Text style={[s.statV, { color: '#d9364a' }]}>{rupees(given)}</Text></View>
        <View style={s.statCard}><Text style={s.statK}>BILLS</Text><Text style={s.statV}>{rb.length}</Text></View>
        <View style={s.statCard}><Text style={s.statK}>AVG BILL</Text><Text style={s.statV}>{rupees(avg)}</Text></View>
      </View>

      <View style={s.card}>
        <Text style={s.cardT}>🏆 Top items</Text>
        {top.length === 0 && <Text style={s.empty}>No sales in this period.</Text>}
        {top.map(([name, v]) => (
          <View key={name} style={s.barWrap}>
            <View style={s.barLabel}>
              <Text style={s.barName}>{name} <Text style={{ color: '#9aa3b2' }}>×{v.qty}</Text></Text>
              <Text style={s.barAmt}>{rupees(v.amt)}</Text>
            </View>
            <View style={s.barTrack}>
              <View style={[s.barFill, { width: `${Math.max(4, Math.round((v.amt / maxAmt) * 100))}%` }]} />
            </View>
          </View>
        ))}
      </View>

      <View style={s.card}>
        <Text style={s.cardT}>⏳ Biggest pending dues</Text>
        {rows.length === 0 && <Text style={s.empty}>No pending dues 🎉</Text>}
        {rows.slice(0, 8).map((r) => (
          <View key={r.customer_id} style={s.dueRow}>
            <View style={{ flex: 1 }}>
              <Text style={s.dueT}>{r.display_name}</Text>
              <Text style={s.dueS}>{r.phone || 'no number'}</Text>
            </View>
            <Text style={[s.dueA, { color: '#d9364a' }]}>{rupees(r.balance)}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  h1: { fontSize: 21, fontWeight: '800', color: '#1c2430', marginBottom: 10 },
  chips: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  chip: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: 999, borderWidth: 1.5, borderColor: '#cfd6e0', backgroundColor: '#fff' },
  chipOn: { borderColor: '#0e7a4f', backgroundColor: '#e2f4ec' },
  chipT: { fontSize: 12.5, fontWeight: '700', color: '#6b7686' },
  chipTOn: { color: '#0b5c3d' },
  statRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  statCard: { flex: 1, backgroundColor: '#fff', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#e5e9f0' },
  statK: { fontSize: 10, fontWeight: '800', color: '#6b7686', letterSpacing: 0.3 },
  statV: { fontSize: 16, fontWeight: '800', marginTop: 3, color: '#1c2430' },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#e5e9f0', marginBottom: 12 },
  cardT: { fontWeight: '800', fontSize: 15, color: '#1c2430', marginBottom: 10 },
  barWrap: { marginBottom: 10 },
  barLabel: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 },
  barName: { fontWeight: '700', fontSize: 13.5, color: '#1c2430' },
  barAmt: { fontWeight: '800', fontSize: 13.5, color: '#1c2430' },
  barTrack: { height: 9, borderRadius: 5, backgroundColor: '#edf0f4', overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 5, backgroundColor: '#0e7a4f' },
  dueRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f0f2f6' },
  dueT: { fontWeight: '700', fontSize: 14.5, color: '#1c2430' },
  dueS: { color: '#6b7686', fontSize: 12, marginTop: 1 },
  dueA: { fontWeight: '800', fontSize: 14.5 },
  empty: { color: '#8b95a5', textAlign: 'center', paddingVertical: 10 },
});
