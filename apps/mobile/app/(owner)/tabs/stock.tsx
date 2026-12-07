import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, Modal, Pressable, RefreshControl,
  StyleSheet, Switch, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { supabase } from '../../../src/lib/supabase';
import { rupees } from '../../../src/lib/types';
import type { Product } from '../../../src/lib/types';

export default function StockScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<Product | 'new' | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('products').select('*').order('name');
    if (error) Alert.alert('Load failed', error.message);
    setProducts((data as Product[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const lowCount = products.filter((p) => p.track_stock && p.stock <= p.low_at).length;

  return (
    <View style={{ flex: 1, backgroundColor: '#f2f4f8' }}>
      <View style={s.head}>
        <View style={{ flex: 1 }}>
          <Text style={s.h1}>📦 Inventory</Text>
          <Text style={s.sub}>{products.length} items{lowCount ? ` · ${lowCount} low` : ''}</Text>
        </View>
        <TouchableOpacity style={s.addBtn} onPress={() => setEdit('new')}>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>＋</Text>
        </TouchableOpacity>
      </View>

      {lowCount > 0 && (
        <View style={s.warnBanner}>
          <Text style={s.warnT}>⚠️ {lowCount} item{lowCount > 1 ? 's' : ''} at or below the alert level. Restock soon.</Text>
        </View>
      )}

      <FlatList
        data={products}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ padding: 14 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor="#0e7a4f" />}
        ListEmptyComponent={<Text style={s.empty}>No products yet.{"\n"}Tap ＋ to add name + price + stock.</Text>}
        renderItem={({ item: p }) => {
          const low = p.track_stock && p.stock <= p.low_at;
          return (
            <TouchableOpacity style={s.row} onPress={() => setEdit(p)}>
              <Text style={{ fontSize: 17 }}>{p.is_active ? (p.track_stock ? '📦' : '♾️') : '🚫'}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.rowT}>
                  {p.name} {low ? <Text style={s.lowBadge}>LOW</Text> : null}
                  {!p.is_active ? <Text style={s.hidBadge}>HIDDEN</Text> : null}
                </Text>
                <Text style={s.rowS}>
                  {rupees(Number(p.price))} · {p.track_stock ? `stock ${p.stock} (alert ≤ ${p.low_at})` : 'not tracked'}
                </Text>
              </View>
              <Text style={{ color: '#9aa3b2', fontSize: 18 }}>›</Text>
            </TouchableOpacity>
          );
        }}
      />

      <ProductModal
        product={edit}
        busy={busy}
        setBusy={setBusy}
        onClose={() => setEdit(null)}
        onSaved={() => { setEdit(null); load(); }}
      />
    </View>
  );
}

function ProductModal({ product, busy, setBusy, onClose, onSaved }: {
  product: Product | 'new' | null;
  busy: boolean; setBusy: (b: boolean) => void;
  onClose: () => void; onSaved: () => void;
}) {
  const isNew = product === 'new';
  const p = isNew ? null : product;
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [track, setTrack] = useState(true);
  const [stock, setStock] = useState('');
  const [lowAt, setLowAt] = useState('');
  const [active, setActive] = useState(true);

  useEffect(() => {
    if (p) {
      setName(p.name); setPrice(String(p.price)); setTrack(p.track_stock);
      setStock(String(p.stock)); setLowAt(String(p.low_at)); setActive(p.is_active);
    } else {
      setName(''); setPrice(''); setTrack(true); setStock(''); setLowAt(''); setActive(true);
    }
  }, [product]);

  const save = async () => {
    if (!name.trim()) return Alert.alert('Name required', 'Enter the product name.');
    const pr = Number(price);
    if (!pr || pr <= 0) return Alert.alert('Price', 'Enter a price above ₹0.');
    const row = {
      name: name.trim(), price: pr, track_stock: track,
      stock: track ? Math.max(0, Number(stock) || 0) : 0,
      low_at: track ? Math.max(0, Number(lowAt) || 0) : 0,
      is_active: active,
    };
    setBusy(true);
    try {
      const { error } = isNew
        ? await supabase.from('products').insert(row)
        : await supabase.from('products').update(row).eq('id', (p as Product).id);
      if (error) throw error;
      onSaved();
    } catch (e: any) { Alert.alert('Could not save', e.message); }
    finally { setBusy(false); }
  };

  const del = async () => {
    if (isNew || !p) return;
    setBusy(true);
    try {
      const { error } = await supabase.from('products').delete().eq('id', p.id);
      if (error) throw error;
      onSaved();
    } catch (e: any) { Alert.alert('Could not delete', e.message); }
    finally { setBusy(false); }
  };

  return (
    <Modal visible={!!product} transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.modalWrap}>
        <View style={s.modal}>
          <Text style={s.mTitle}>{isNew ? '＋ Add product' : '✏️ Edit product'}</Text>
          <Text style={s.label}>Name</Text>
          <TextInput style={s.input} value={name} onChangeText={setName} placeholder="e.g. Masala Maggi" placeholderTextColor="#9aa3b2" />
          <Text style={s.label}>Price ₹</Text>
          <TextInput style={s.input} value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="60" placeholderTextColor="#9aa3b2" />

          <View style={s.switchRow}>
            <Text style={s.switchT}>Track stock quantity</Text>
            <Switch value={track} onValueChange={setTrack} trackColor={{ true: '#0e7a4f' }} />
          </View>
          {track && (
            <>
              <Text style={s.label}>Quantity in stock</Text>
              <TextInput style={s.input} value={stock} onChangeText={setStock} keyboardType="number-pad" placeholder="25" placeholderTextColor="#9aa3b2" />
              <Text style={s.label}>Remind me when stock goes below</Text>
              <TextInput style={s.input} value={lowAt} onChangeText={setLowAt} keyboardType="number-pad" placeholder="6" placeholderTextColor="#9aa3b2" />
            </>
          )}
          <View style={s.switchRow}>
            <Text style={s.switchT}>Show on billing screen</Text>
            <Switch value={active} onValueChange={setActive} trackColor={{ true: '#0e7a4f' }} />
          </View>

          <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
            {!isNew && (
              <TouchableOpacity style={[s.btn, { backgroundColor: '#fdeaea', flex: 0.35 }]} onPress={del} disabled={busy}>
                <Text style={[s.btnT, { color: '#d9364a' }]}>🗑</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={[s.btn, { flex: 1 }]} onPress={save} disabled={busy}>
              <Text style={s.btnT}>{busy ? 'Saving…' : isNew ? 'Add product' : 'Save changes'}</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity onPress={onClose} style={{ marginTop: 10, alignItems: 'center' }}>
            <Text style={{ color: '#6b7686', fontWeight: '600' }}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', padding: 14, paddingBottom: 8, gap: 10 },
  h1: { fontSize: 21, fontWeight: '800', color: '#1c2430' },
  sub: { color: '#6b7686', fontSize: 12.5 },
  addBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#0e7a4f', alignItems: 'center', justifyContent: 'center' },
  warnBanner: { marginHorizontal: 14, marginBottom: 6, backgroundColor: '#fdf3dd', borderWidth: 1, borderColor: '#ecd9b0', borderRadius: 11, padding: 10 },
  warnT: { color: '#9a6b00', fontWeight: '700', fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 13, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#e5e9f0' },
  rowT: { fontWeight: '700', fontSize: 15, color: '#1c2430' },
  rowS: { color: '#6b7686', fontSize: 12.5, marginTop: 1 },
  lowBadge: { color: '#d9364a', backgroundColor: '#fdeaea', fontSize: 9, fontWeight: '900', borderRadius: 4, overflow: 'hidden', paddingHorizontal: 4 },
  hidBadge: { color: '#6b7686', backgroundColor: '#eef1f5', fontSize: 9, fontWeight: '900', borderRadius: 4, overflow: 'hidden', paddingHorizontal: 4 },
  empty: { textAlign: 'center', color: '#8b95a5', marginTop: 40, lineHeight: 21 },
  modalWrap: { flex: 1, backgroundColor: 'rgba(15,23,36,0.5)', justifyContent: 'flex-end' },
  modal: { backgroundColor: '#fff', borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 18, paddingBottom: 30 },
  mTitle: { fontSize: 17, fontWeight: '800', color: '#1c2430', marginBottom: 4 },
  label: { fontSize: 12.5, fontWeight: '700', color: '#6b7686', marginTop: 10, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: '#cfd6e0', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, fontSize: 15.5, color: '#1c2430' },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 },
  switchT: { fontWeight: '700', color: '#1c2430', fontSize: 14.5 },
  btn: { backgroundColor: '#0e7a4f', borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  btnT: { color: '#fff', fontWeight: '800', fontSize: 15 },
});
