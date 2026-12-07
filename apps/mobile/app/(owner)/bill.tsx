import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet,
  Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { supabase } from '../../src/lib/supabase';
import { rupees } from '../../src/lib/types';
import type { BillItem, Product } from '../../src/lib/types';
import { Watermark } from '../../src/components/Brand';

export default function BillScreen() {
  const { cid, name } = useLocalSearchParams<{ cid: string; name: string }>();
  const [products, setProducts] = useState<Product[]>([]);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [custom, setCustom] = useState<BillItem[]>([]);
  const [cName, setCName] = useState('');
  const [cPrice, setCPrice] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState(false);
  const [q, setQ] = useState('');

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('is_active', true)
        .order('name');
      if (error) Alert.alert('Load failed', error.message);
      setProducts((data as Product[]) ?? []);
      setLoading(false);
    })();
  }, []);

  const step = (id: string, d: number) =>
    setQty((prev) => {
      const next = Math.max(0, Math.min(999, (prev[id] ?? 0) + d));
      const copy = { ...prev };
      if (next === 0) delete copy[id]; else copy[id] = next;
      return copy;
    });

  const billItems: BillItem[] = useMemo(() => {
    const fromProducts = Object.entries(qty).map(([pid, n]) => {
      const p = products.find((x) => x.id === pid)!;
      return { name: p.name, price: Number(p.price), qty: n, product_id: p.id };
    });
    return [...fromProducts, ...custom];
  }, [qty, custom, products]);

  const total = billItems.reduce((s, i) => s + i.price * i.qty, 0);
  const count = billItems.length;

  const addCustom = () => {
    const price = Number(cPrice);
    if (!cName.trim() || !price || price <= 0) return Alert.alert('Missing', 'Enter item name and price.');
    setCustom((c) => [...c, { name: cName.trim(), price, qty: 1 }]);
    setCName(''); setCPrice('');
  };

  const confirm = async () => {
    setBusy(true);
    try {
      const { error } = await supabase.rpc('create_bill', {
        p_customer_id: cid!, p_items: billItems, p_total: total, p_note: '',
      });
      if (error) throw error;
      setSummary(false);
      Alert.alert('Bill saved ✓', `${rupees(total)} added to ${name}'s khata.`, [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (e: any) {
      Alert.alert('Could not save', e.message);
    } finally {
      setBusy(false);
    }
  };

  const shown = products.filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()));

  if (loading) return <View style={s.center}><ActivityIndicator size="large" color="#0e7a4f" /></View>;

  return (
    <View style={{ flex: 1, backgroundColor: '#f2f4f8' }}>
      <View style={s.head}>
        <TouchableOpacity onPress={() => (count ? Alert.alert('Leave?', 'This bill is not saved yet.', [
          { text: 'Stay', style: 'cancel' }, { text: 'Leave', onPress: () => router.back() },
        ]) : router.back())} style={s.back}>
          <Text style={{ fontSize: 18, color: '#0b5c3d', fontWeight: '800' }}>←</Text>
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.h1} numberOfLines={1}>Bill — {name}</Text>
          <Text style={s.sub}>Tap ＋ on items, then Summary</Text>
        </View>
      </View>

      <View style={{ paddingHorizontal: 14 }}>
        <TextInput style={s.search} placeholder="🔍 Find item" placeholderTextColor="#9aa3b2"
          value={q} onChangeText={setQ} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 120 }}>
        <View style={s.grid}>
          {shown.map((p) => {
            const n = qty[p.id] ?? 0;
            const low = p.track_stock && p.stock <= p.low_at;
            return (
              <View key={p.id} style={[s.card, n > 0 && s.cardOn]}>
                <Text style={s.pname}>
                  {p.name} {low ? <Text style={s.lowBadge}>LOW</Text> : null}
                </Text>
                <Text style={s.pprice}>{rupees(Number(p.price))}{p.track_stock ? ` · ${p.stock} in stock` : ''}</Text>
                <View style={s.step}>
                  <TouchableOpacity style={[s.stepBtn, n === 0 && { opacity: 0.35 }]} disabled={n === 0} onPress={() => step(p.id, -1)}>
                    <Text style={s.stepTxt}>−</Text>
                  </TouchableOpacity>
                  <Text style={s.qty}>{n}</Text>
                  <TouchableOpacity style={s.stepBtn} onPress={() => step(p.id, 1)}>
                    <Text style={s.stepTxt}>＋</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
          {shown.length === 0 && (
            <Text style={s.empty}>No products. Add them in the Stock tab, or use "Other item" below.</Text>
          )}
        </View>

        <View style={s.otherBox}>
          <Text style={s.otherT}>➕ Other item (not in list)</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput style={[s.input, { flex: 2 }]} placeholder="Item name" placeholderTextColor="#9aa3b2"
              value={cName} onChangeText={setCName} />
            <TextInput style={[s.input, { flex: 1 }]} placeholder="₹" placeholderTextColor="#9aa3b2"
              keyboardType="decimal-pad" value={cPrice} onChangeText={setCPrice} />
          </View>
          <TouchableOpacity style={s.addBtn} onPress={addCustom}>
            <Text style={s.addBtnT}>Add to bill</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {count > 0 && !summary && (
        <View style={s.billbar}>
          <View>
            <Text style={s.billK}>BILL TOTAL</Text>
            <Text style={s.billV}>{rupees(total)}</Text>
          </View>
          <TouchableOpacity style={s.sumBtn} onPress={() => setSummary(true)}>
            <Text style={s.sumBtnT}>Summary ⥁</Text>
          </TouchableOpacity>
        </View>
      )}

      <Modal visible={summary} animationType="slide" transparent onRequestClose={() => setSummary(false)}>
        <View style={s.modalWrap}>
          <View style={s.modal}>
            <Watermark size={200} style={{ top: 90 }} />
            <Text style={s.mTitle}>Confirm bill — {name}</Text>
            <ScrollView style={{ maxHeight: 300 }}>
              {billItems.map((i, k) => (
                <View key={k} style={s.li}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.liT}>{i.name} <Text style={{ color: '#6b7686' }}>× {i.qty}</Text></Text>
                    <Text style={s.liS}>{rupees(i.price)} each</Text>
                  </View>
                  <Text style={s.liA}>{rupees(i.price * i.qty)}</Text>
                </View>
              ))}
            </ScrollView>
            <View style={s.totalBox}>
              <Text style={s.totalT}>TOTAL</Text>
              <Text style={s.totalV}>{rupees(total)}</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
              <TouchableOpacity style={[s.btn, { backgroundColor: '#eef1f5' }]} onPress={() => setSummary(false)}>
                <Text style={[s.btnT, { color: '#1c2430' }]}>↩ Go back</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.btn, { flex: 1.4 }]} onPress={confirm} disabled={busy}>
                {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.btnT}>✅ Confirm</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, paddingBottom: 8 },
  back: { width: 38, height: 38, borderRadius: 11, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#e5e9f0' },
  h1: { fontSize: 19, fontWeight: '800', color: '#1c2430' },
  sub: { color: '#6b7686', fontSize: 12.5 },
  search: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#e5e9f0', borderRadius: 11, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: '#1c2430' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  card: { width: '48.6%', backgroundColor: '#fff', borderRadius: 13, padding: 11, borderWidth: 1.5, borderColor: '#e5e9f0' },
  cardOn: { borderColor: '#0e7a4f', backgroundColor: '#e2f4ec' },
  pname: { fontWeight: '800', fontSize: 13.5, color: '#1c2430', minHeight: 34 },
  pprice: { color: '#6b7686', fontSize: 12.5, fontWeight: '600', marginTop: 2 },
  lowBadge: { color: '#9a6b00', backgroundColor: '#fdf3dd', fontSize: 9, fontWeight: '900', borderRadius: 4, overflow: 'hidden', paddingHorizontal: 4, paddingVertical: 1 },
  step: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#f4f7f5', borderRadius: 9, padding: 3, marginTop: 8 },
  stepBtn: { width: 34, height: 34, borderRadius: 8, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', elevation: 1 },
  stepTxt: { fontSize: 18, fontWeight: '800', color: '#0b5c3d' },
  qty: { fontSize: 16, fontWeight: '800', minWidth: 26, textAlign: 'center', color: '#1c2430' },
  empty: { color: '#8b95a5', textAlign: 'center', marginTop: 24, lineHeight: 21 },
  otherBox: { backgroundColor: '#fff', borderRadius: 13, padding: 13, borderWidth: 1, borderColor: '#e5e9f0', marginTop: 12 },
  otherT: { fontWeight: '800', fontSize: 14, color: '#1c2430', marginBottom: 8 },
  input: { borderWidth: 1, borderColor: '#cfd6e0', borderRadius: 10, paddingHorizontal: 11, paddingVertical: 10, fontSize: 15, color: '#1c2430', backgroundColor: '#fff' },
  addBtn: { backgroundColor: '#e2f4ec', borderRadius: 9, paddingVertical: 10, alignItems: 'center', marginTop: 8 },
  addBtnT: { color: '#0b5c3d', fontWeight: '800' },
  billbar: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#fff', borderTopWidth: 1.5, borderTopColor: '#e5e9f0', flexDirection: 'row', alignItems: 'center', padding: 14, paddingBottom: 20, gap: 12 },
  billK: { fontSize: 10.5, fontWeight: '800', color: '#6b7686', letterSpacing: 0.4 },
  billV: { fontSize: 21, fontWeight: '800', color: '#1c2430' },
  sumBtn: { flex: 1, backgroundColor: '#0e7a4f', borderRadius: 12, paddingVertical: 13, alignItems: 'center', marginLeft: 'auto' },
  sumBtnT: { color: '#fff', fontWeight: '800', fontSize: 15 },
  modalWrap: { flex: 1, backgroundColor: 'rgba(15,23,36,0.5)', justifyContent: 'flex-end' },
  modal: { backgroundColor: '#fff', borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 18, paddingBottom: 34 },
  mTitle: { fontSize: 17, fontWeight: '800', color: '#1c2430', marginBottom: 10 },
  li: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f0f2f6' },
  liT: { fontWeight: '700', fontSize: 14.5, color: '#1c2430' },
  liS: { color: '#6b7686', fontSize: 12, marginTop: 1 },
  liA: { fontWeight: '800', fontSize: 14.5, color: '#1c2430' },
  totalBox: { backgroundColor: '#e2f4ec', borderRadius: 12, padding: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
  totalT: { fontWeight: '900', color: '#0b5c3d', fontSize: 13 },
  totalV: { fontSize: 26, fontWeight: '800', color: '#0b5c3d' },
  btn: { flex: 1, borderRadius: 12, paddingVertical: 13, alignItems: 'center', backgroundColor: '#0e7a4f' },
  btnT: { color: '#fff', fontWeight: '800', fontSize: 15 },
});
