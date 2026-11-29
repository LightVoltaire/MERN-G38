import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../styles';
import { useCart } from '../context/CartContext';

export default function CartScreen() {
  const { items, updateQty, clearCart, subtotal } = useCart();
  const [checkedOut, setCheckedOut] = useState(false);

  const handleCheckout = () => {
    clearCart();
    setCheckedOut(true);
    setTimeout(() => setCheckedOut(false), 3000);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>YOUR BAG</Text>
        <Text style={styles.heading}>Cart</Text>
      </View>

      {checkedOut ? (
        <View style={styles.emptyWrap}>
          <Ionicons name="checkmark-circle" size={64} color={COLORS.accent} />
          <Text style={styles.emptyTitle}>Order Confirmed</Text>
          <Text style={styles.emptySub}>Your collectibles are reserved.</Text>
        </View>
      ) : items.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Ionicons name="bag-outline" size={56} color={COLORS.textMuted} />
          <Text style={styles.emptyTitle}>Your bag is empty</Text>
          <Text style={styles.emptySub}>Add figurines from Shop or Scan a barcode.</Text>
        </View>
      ) : (
        <>
          <FlatList
            data={items}
            keyExtractor={(item) => String(item._id)}
            contentContainerStyle={{ padding: 16, gap: 10 }}
            renderItem={({ item }) => (
              <View style={styles.itemCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemName}>{item.name}</Text>
                  <Text style={styles.itemMeta}>{item.manufacturer}</Text>
                  <Text style={styles.itemPrice}>
                    ${(Number(item.price || 0) * item.qty).toFixed(2)}
                  </Text>
                </View>
                <View style={styles.stepper}>
                  <TouchableOpacity
                    style={styles.stepBtn}
                    onPress={() => updateQty(item._id, -1)}
                  >
                    <Ionicons name="remove" size={16} color={COLORS.text} />
                  </TouchableOpacity>
                  <Text style={styles.qty}>{item.qty}</Text>
                  <TouchableOpacity
                    style={styles.stepBtn}
                    onPress={() => updateQty(item._id, 1)}
                  >
                    <Ionicons name="add" size={16} color={COLORS.text} />
                  </TouchableOpacity>
                </View>
              </View>
            )}
          />

          <View style={styles.footer}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalValue}>${subtotal.toFixed(2)}</Text>
            </View>
            <TouchableOpacity style={styles.checkoutBtn} onPress={handleCheckout}>
              <Text style={styles.checkoutText}>Complete Order</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
  eyebrow: { color: COLORS.accent, fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  heading: { color: COLORS.text, fontSize: 28, fontWeight: '900', letterSpacing: -0.6 },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  emptyTitle: { color: COLORS.text, fontSize: 20, fontWeight: '800', marginTop: 14 },
  emptySub: { color: COLORS.textMuted, marginTop: 6, textAlign: 'center' },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  itemName: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
  itemMeta: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  itemPrice: { color: COLORS.accent, fontSize: 15, fontWeight: '800', marginTop: 6 },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceLight,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  stepBtn: { padding: 8 },
  qty: { color: COLORS.text, fontWeight: '800', minWidth: 24, textAlign: 'center' },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  totalLabel: { color: COLORS.textMuted, fontSize: 15, fontWeight: '600' },
  totalValue: { color: COLORS.text, fontSize: 22, fontWeight: '900' },
  checkoutBtn: {
    backgroundColor: COLORS.accent,
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
  },
  checkoutText: { color: '#000', fontWeight: '800', fontSize: 16 },
});