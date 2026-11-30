import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../styles';
import { useCart } from '../context/CartContext';

const API_BASE = 'https://mern.rgod.me';

export default function CartScreen({ user, navigation }) {
  const { items, updateQty, clearCart, subtotal } = useCart();
  const [checkedOut, setCheckedOut] = useState(false);
  const [cards, setCards] = useState([]);
  const [selectedCardId, setSelectedCardId] = useState('');

  const userId = user?.id || user?._id || '';
  const merchantFee = subtotal * 0.15;
  const total = subtotal + merchantFee;
  const hasPaymentMethod = cards.length > 0;
  const activeCard = cards.find((c) => c.id === selectedCardId) || cards[0];

  const loadCards = async () => {
    if (!userId) return;
    try {
      const res = await fetch(`${API_BASE}/api/payment-methods/${userId}`);
      if (res.ok) {
        const list = await res.json();
        setCards(list);
        if (list.length > 0) setSelectedCardId((prev) => prev || list[0].id);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadCards();
    const unsub = navigation?.addListener?.('focus', loadCards);
    return unsub;
  }, [userId, navigation]);

  const handleCheckout = async () => {
    if (!hasPaymentMethod) {
      Alert.alert(
        'Payment Method Required',
        'Please add a payment method in your Profile before checking out.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Go to Profile', onPress: () => navigation?.navigate?.('Profile') },
        ]
      );
      return;
    }

    try {
      if (userId) {
        const res = await fetch(`${API_BASE}/api/cart/checkout`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, paymentMethodId: activeCard?.id }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          Alert.alert('Checkout Failed', err.error || 'Could not complete order.');
          return;
        }
      }
      clearCart();
      setCheckedOut(true);
      setTimeout(() => setCheckedOut(false), 3000);
    } catch {
      Alert.alert('Network Error', 'Could not reach the server.');
    }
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
            <View style={styles.feeRow}>
              <Text style={styles.feeLabel}>Subtotal</Text>
              <Text style={styles.feeVal}>${subtotal.toFixed(2)}</Text>
            </View>
            <View style={styles.feeRow}>
              <Text style={styles.feeLabel}>Merchant fee (15%)</Text>
              <Text style={styles.feeVal}>${merchantFee.toFixed(2)}</Text>
            </View>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalValue}>${total.toFixed(2)}</Text>
            </View>

            {hasPaymentMethod ? (
              <View style={styles.paymentPill}>
                <Ionicons name="card-outline" size={16} color={COLORS.accent} />
                <Text style={styles.paymentText}>
                  {activeCard.brand} •••• {activeCard.last4} (Exp {activeCard.expiry})
                </Text>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.warningPill}
                onPress={() => navigation?.navigate?.('Profile')}
              >
                <Ionicons name="warning-outline" size={16} color="#f59e0b" />
                <Text style={styles.warningText}>
                  No payment method. Tap to add a card in Profile.
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.checkoutBtn, !hasPaymentMethod && styles.checkoutBtnDisabled]}
              onPress={handleCheckout}
            >
              <Text style={styles.checkoutText}>
                {hasPaymentMethod ? 'Complete Order' : 'Add Payment Method to Buy'}
              </Text>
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
  feeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  feeLabel: { color: COLORS.textMuted, fontSize: 13 },
  feeVal: { color: COLORS.text, fontSize: 13, fontWeight: '600' },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 12,
  },
  totalLabel: { color: COLORS.textMuted, fontSize: 15, fontWeight: '600' },
  totalValue: { color: COLORS.text, fontSize: 22, fontWeight: '900' },
  paymentPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.bg,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  paymentText: { color: COLORS.text, fontSize: 13, fontWeight: '600' },
  warningPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    marginBottom: 12,
  },
  warningText: { color: '#f59e0b', fontSize: 12, fontWeight: '700', flex: 1 },
  checkoutBtn: {
    backgroundColor: COLORS.accent,
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
  },
  checkoutBtnDisabled: { opacity: 0.5 },
  checkoutText: { color: '#000', fontWeight: '800', fontSize: 16 },
});
