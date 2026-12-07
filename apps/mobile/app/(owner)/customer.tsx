import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet,
  Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { supabase } from '../../src/lib/supabase';
import { rupees } from '../../src/lib/types';
import type { Bill, Payment } from '../../src/lib/types';
import { Watermark } from '../../src/components/Brand';

export default function CustomerDetail() {
  const { cid, name } = useLocalSearchParams<{ cid: string; name: string }>();
  const [bills, setBills] = useState<Bill[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [balance, setBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [b, p, bal] = await Promise.all([
      supabase.from('bills').select('*').eq('customer_id', cid).order('created_at', { ascending: false }),
      supabase.from('payments').select('*').eq('customer_id', cid).order('created_at', { ascending: false }),
      supabase.rpc('customer_balance', { p_customer: cid }),
    ]);
    setBills((b.data as Bill[]) ?? []);
    setPayments((p.data as Payment[]) ?? []);
    setBalance(Number(bal.data ?? 0));
    setLoading(false);
  }, [cid]);

  useEffect(() => { load(); }, [load]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const entries = [
    ...bills.map((b) => ({ kind: 'bill' as const, at: b.created_at, o: b })),
    ...payments.map((p) => ({ kind: 'pay' as const, at: p.created_at, o: p })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  const fmt = (iso: string) => {
    const d = new Date(iso);
    const today = new Date();
    const t = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    if (d.toDateString() === today.toDateString()) return 'Today ' + t;
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) + ', ' + t;
  };

  const voidBill = (b: Bill) =>
    Alert.alert('Cancel bill?', `Remove ${rupees(Number(b.total))} from ${name}'s khata?`, [
      { text: 'No', style: 'cancel' },
      {
        text: 'Cancel bill',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          const { error } = await supabase.from('bills').update({ is_void: true }).eq('id', b.id);
          setBusy(false);
          if (error) return Alert.alert('Failed', error.message);
          load();
        },
      },
    ]);

  if (loading) return <View style={s.center}><ActivityIndicator size="large" color="#0e7a4f" /></View>;

  return (
    <View style={{ flex: 1, backgroundColor: '#f2f4f8' }}>
      <Watermark size={220} />
      <View style={s.head}>
        <TouchableOpacity onPress={() => router.back()} style={s.back}>
          <Text style={{ color: '#0b5c3d', fontWeight: '800', fontSize: 18 }}>←</Text>
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.h1}>{name}</Text>
          <Text style={s.sub}>{entries.length} entries</Text>
        </View>
        <TouchableOpacity style={s.newBill} onPress={() => router.push({ pathname: '/(owner)/bill', params: { cid, name } })}>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>＋ Bill</Text>
        </TouchableOpacity>
      </View>

      <View style={s.balanceBox}>
        <Text style={s.balanceK}>BALANCE (OWES YOU)</Text>
        <Text style={[s.balanceV, { color: balance > 0.004 ? '#d9364a' : '#0e7a4f' }]}>{rupees(Math.max(balance, 0))}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 14 }}>
        {entries.length === 0 && <Text style={s.empty}>No entries yet.</Text>}
        {entries.map((e, i) =>
          e.kind === 'bill' ? (
            <View key={'b' + i} style={[s.grp, e.o.is_void && { opacity: 0.55 }]}>
              <View style={s.grpH}>
                <Text style={s.grpHT}>🧾 {fmt(e.at)}</Text>
                <Text style={s.grpHA}>{rupees(Number(e.o.total))}</Text>
              </View>
              {(e.o.items ?? []).map((it, k) => (
                <View key={k} style={s.li}>
                  <Text style={s.liT}>{it.name} × {it.qty}</Text>
                  <Text style={s.liA}>{rupees(it.price * it.qty)}</Text>
                </View>
              ))}
              {e.o.is_void
                ? <Text style={s.voidT}>cancelled</Text>
                : <TouchableOpacity onPress={() => voidBill(e.o)}><Text style={s.voidBtn}>cancel this bill</Text></TouchableOpacity>}
            </View>
          ) : (
            <View key={'p' + i} style={[s.grp, { backgroundColor: '#f0faf4', borderColor: '#cde9da' }, e.o.is_void && { opacity: 0.55 }]}>
              <View style={s.grpH}>
                <Text style={s.grpHT}>💰 Payment · {e.o.method}</Text>
                <Text style={[s.grpHA, { color: '#0e7a4f' }]}>−{rupees(Number(e.o.amount))}</Text>
              </View>
            </View>
          )
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, paddingBottom: 8 },
  back: { width: 38, height: 38, borderRadius: 11, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#e5e9f0' },
  h1: { fontSize: 20, fontWeight: '800', color: '#1c2430' },
  sub: { color: '#6b7686', fontSize: 12.5 },
  newBill: { backgroundColor: '#0e7a4f', borderRadius: 11, paddingHorizontal: 14, paddingVertical: 10 },
  balanceBox: { marginHorizontal: 14, marginBottom: 10, backgroundColor: '#fff', borderRadius: 13, padding: 14, borderWidth: 1, borderColor: '#e5e9f0', alignItems: 'center' },
  balanceK: { fontSize: 10.5, fontWeight: '800', color: '#6b7686', letterSpacing: 0.4 },
  balanceV: { fontSize: 30, fontWeight: '800', marginTop: 2 },
  grp: { backgroundColor: '#fff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#e5e9f0', marginBottom: 9 },
  grpH: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  grpHT: { fontSize: 12, fontWeight: '800', color: '#6b7686' },
  grpHA: { fontSize: 13, fontWeight: '800', color: '#1c2430' },
  li: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: '#f0f2f6' },
  liT: { fontWeight: '600', fontSize: 14, color: '#1c2430' },
  liA: { fontWeight: '800', fontSize: 14, color: '#1c2430' },
  voidT: { color: '#9aa3b2', fontWeight: '700', fontSize: 12, marginTop: 4 },
  voidBtn: { color: '#9aa3b2', fontSize: 12, textDecorationLine: 'underline', marginTop: 4 },
  empty: { textAlign: 'center', color: '#8b95a5', marginTop: 30 },
});
