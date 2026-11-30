import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../styles';

const API_BASE = 'https://mern.rgod.me';
const SUPPORT_TOPICS = [
  'Order / Shipping Issue',
  'Payment Failed',
  'Delete Account / Data',
  'Report a Listing',
  'Other',
];

export default function ProfileScreen({ user, onLogout }) {
  const userId = user?.id || user?._id || '';
  const fullName =
    [user?.firstName, user?.lastName].filter(Boolean).join(' ') ||
    user?.username ||
    'Collector';
  const initials = fullName.slice(0, 2).toUpperCase();
  const isAdmin = user?.role === 'admin' || user?.username === 'admin';

  const [tab, setTab] = useState('listings');
  const [myListings, setMyListings] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [sales, setSales] = useState([]);
  const [cards, setCards] = useState([]);
  const [loadingData, setLoadingData] = useState(false);

  // Payment modal
  const [payModal, setPayModal] = useState(false);
  const [holderName, setHolderName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [payBusy, setPayBusy] = useState(false);

  // Change Password modal
  const [pwModal, setPwModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  // Support modal
  const [supportModal, setSupportModal] = useState(false);
  const [topic, setTopic] = useState(SUPPORT_TOPICS[0]);
  const [supportMessage, setSupportMessage] = useState('');
  const [supportBusy, setSupportBusy] = useState(false);

  const loadProfileData = async () => {
    if (!userId) return;
    setLoadingData(true);
    try {
      const [figRes, ordRes, cardRes] = await Promise.all([
        fetch(`${API_BASE}/api/figures`),
        fetch(`${API_BASE}/api/orders/${userId}`),
        fetch(`${API_BASE}/api/payment-methods/${userId}`),
      ]);
      if (figRes.ok) {
        const all = await figRes.json();
        setMyListings(all.filter((f) => String(f.userId) === String(userId)));
      }
      if (ordRes.ok) {
        const ordData = await ordRes.json();
        setPurchases(ordData.purchases || []);
        setSales(ordData.sales || []);
      }
      if (cardRes.ok) {
        setCards(await cardRes.json());
      }
    } catch {
      // ignore network error
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    loadProfileData();
  }, [userId]);

  const handleDeleteListing = (fig) => {
    Alert.alert('Delete Listing', `Remove "${fig.name}" from the marketplace?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const res = await fetch(`${API_BASE}/api/figures/${fig._id}`, {
              method: 'DELETE',
              headers: { 'x-user-id': userId },
            });
            if (res.ok) loadProfileData();
            else Alert.alert('Error', 'Could not delete listing.');
          } catch {
            Alert.alert('Error', 'Network error.');
          }
        },
      },
    ]);
  };

  const handleAddCard = async () => {
    if (!cardNumber.trim() || !expiry.trim()) {
      Alert.alert('Missing Fields', 'Enter card number and expiry (MM/YY).');
      return;
    }
    setPayBusy(true);
    try {
      const res = await fetch(`${API_BASE}/api/payment-methods/${userId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ holderName: holderName.trim() || fullName, cardNumber, expiry }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setHolderName('');
        setCardNumber('');
        setExpiry('');
        loadProfileData();
      } else {
        Alert.alert('Error', data.error || 'Could not save card.');
      }
    } catch {
      Alert.alert('Error', 'Network error.');
    } finally {
      setPayBusy(false);
    }
  };

  const handleDeleteCard = async (cardId) => {
    try {
      const res = await fetch(`${API_BASE}/api/payment-methods/${userId}/${cardId}`, { method: 'DELETE' });
      if (res.ok) loadProfileData();
    } catch {
      // ignore
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword) {
      Alert.alert('Missing Fields', 'Enter your current and new password.');
      return;
    }
    setPwBusy(true);
    try {
      const res = await fetch(`${API_BASE}/api/change-password`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        Alert.alert('Success', data.message || 'Password updated!');
        setPwModal(false);
        setCurrentPassword('');
        setNewPassword('');
      } else {
        Alert.alert('Error', data.error || 'Could not update password.');
      }
    } catch {
      Alert.alert('Error', 'Network error.');
    } finally {
      setPwBusy(false);
    }
  };

  const handleSendSupport = async () => {
    if (!supportMessage.trim()) {
      Alert.alert('Missing Message', 'Please describe your issue.');
      return;
    }
    setSupportBusy(true);
    try {
      const res = await fetch(`${API_BASE}/api/support`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          username: user?.username,
          email: user?.email,
          topic,
          message: supportMessage.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        Alert.alert('Sent', data.message || 'Support request sent!');
        setSupportModal(false);
        setSupportMessage('');
      } else {
        Alert.alert('Error', data.error || 'Could not send support request.');
      }
    } catch {
      Alert.alert('Error', 'Network error.');
    } finally {
      setSupportBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
        <View style={styles.header}>
          <Text style={styles.eyebrow}>COLLECTOR HUB</Text>
          <Text style={styles.heading}>Profile</Text>
        </View>

        {/* Collector Header Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{fullName}</Text>
            <Text style={styles.handle}>@{user?.username || 'collector'}</Text>
            <View style={styles.verifiedBadge}>
              <Ionicons name={isAdmin ? 'shield-checkmark' : 'checkmark-circle'} size={14} color={COLORS.accent} />
              <Text style={styles.verifiedText}>{isAdmin ? 'Admin' : 'Verified Collector'}</Text>
            </View>
          </View>
          <TouchableOpacity onPress={loadProfileData}>
            <Ionicons name="refresh" size={20} color={COLORS.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Activity Tabs */}
        <View style={styles.tabRow}>
          {[
            { key: 'listings', label: `Listings (${myListings.length})` },
            { key: 'purchases', label: `Purchases (${purchases.length})` },
            { key: 'sales', label: `Sales (${sales.length})` },
          ].map((t) => (
            <TouchableOpacity
              key={t.key}
              style={[styles.tabBtn, tab === t.key && styles.tabBtnActive]}
              onPress={() => setTab(t.key)}
            >
              <Text style={[styles.tabText, tab === t.key && styles.tabTextActive]}>{t.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Tab Content */}
        <View style={styles.sectionCard}>
          {loadingData ? (
            <ActivityIndicator color={COLORS.accent} style={{ paddingVertical: 16 }} />
          ) : tab === 'listings' ? (
            myListings.length === 0 ? (
              <Text style={styles.emptyText}>No active listings yet.</Text>
            ) : (
              myListings.map((fig) => (
                <View key={fig._id} style={styles.itemRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle}>{fig.name}</Text>
                    <Text style={styles.itemSub}>${Number(fig.price).toFixed(2)} · Stock: {fig.stock}</Text>
                  </View>
                  <TouchableOpacity onPress={() => handleDeleteListing(fig)} style={styles.trashBtn}>
                    <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
                  </TouchableOpacity>
                </View>
              ))
            )
          ) : tab === 'purchases' ? (
            purchases.length === 0 ? (
              <Text style={styles.emptyText}>No purchases yet.</Text>
            ) : (
              purchases.map((ord) => (
                <View key={ord._id} style={styles.itemRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle}>Order #{String(ord._id).slice(-6).toUpperCase()}</Text>
                    <Text style={styles.itemSub}>
                      {ord.items?.length || 0} item(s) · {new Date(ord.createdAt).toLocaleDateString()}
                    </Text>
                  </View>
                  <Text style={styles.priceText}>${Number(ord.total).toFixed(2)}</Text>
                </View>
              ))
            )
          ) : sales.length === 0 ? (
            <Text style={styles.emptyText}>No sales yet.</Text>
          ) : (
            sales.map((sale, idx) => (
              <View key={idx} style={styles.itemRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>{sale.name} (x{sale.quantity})</Text>
                  <Text style={styles.itemSub}>Buyer: @{sale.buyerUsername}</Text>
                </View>
                <Text style={[styles.priceText, { color: '#34d399' }]}>
                  +${(Number(sale.price) * Number(sale.quantity)).toFixed(2)}
                </Text>
              </View>
            ))
          )}
        </View>

        {/* Account & Support Actions */}
        <View style={styles.infoCard}>
          <TouchableOpacity style={styles.actionRow} onPress={() => setPayModal(true)}>
            <View style={styles.actionLeft}>
              <Ionicons name="card-outline" size={18} color={COLORS.accent} />
              <Text style={styles.actionLabel}>Payment Methods ({cards.length})</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionRow} onPress={() => setPwModal(true)}>
            <View style={styles.actionLeft}>
              <Ionicons name="key-outline" size={18} color={COLORS.accent} />
              <Text style={styles.actionLabel}>Change Password</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity style={[styles.actionRow, { borderBottomWidth: 0 }]} onPress={() => setSupportModal(true)}>
            <View style={styles.actionLeft}>
              <Ionicons name="help-buoy-outline" size={18} color={COLORS.accent} />
              <Text style={styles.actionLabel}>Contact Support</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.logoutBtn} onPress={onLogout}>
          <Ionicons name="log-out-outline" size={18} color={COLORS.danger} />
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Payment Methods Modal */}
      <Modal visible={payModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Payment Methods</Text>
            {cards.length > 0 && (
              <View style={{ marginBottom: 12 }}>
                {cards.map((c) => (
                  <View key={c.id} style={styles.itemRow}>
                    <View>
                      <Text style={styles.itemTitle}>{c.brand} •••• {c.last4}</Text>
                      <Text style={styles.itemSub}>{c.holderName} · Exp {c.expiry}</Text>
                    </View>
                    <TouchableOpacity onPress={() => handleDeleteCard(c.id)}>
                      <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
            <Text style={styles.modalLabel}>Add a new card:</Text>
            <TextInput
              style={styles.input}
              placeholder="Name on card"
              placeholderTextColor={COLORS.textMuted}
              value={holderName}
              onChangeText={setHolderName}
            />
            <TextInput
              style={styles.input}
              placeholder="Card number"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="number-pad"
              value={cardNumber}
              onChangeText={setCardNumber}
            />
            <TextInput
              style={styles.input}
              placeholder="Expiry (MM/YY)"
              placeholderTextColor={COLORS.textMuted}
              value={expiry}
              onChangeText={setExpiry}
            />
            <TouchableOpacity style={styles.primaryBtn} onPress={handleAddCard} disabled={payBusy}>
              <Text style={styles.primaryBtnText}>{payBusy ? 'Saving...' : 'Save Card'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setPayModal(false)}>
              <Text style={styles.cancelBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Change Password Modal */}
      <Modal visible={pwModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Change Password</Text>
            <TextInput
              style={styles.input}
              placeholder="Current password"
              placeholderTextColor={COLORS.textMuted}
              secureTextEntry
              value={currentPassword}
              onChangeText={setCurrentPassword}
            />
            <TextInput
              style={styles.input}
              placeholder="New password"
              placeholderTextColor={COLORS.textMuted}
              secureTextEntry
              value={newPassword}
              onChangeText={setNewPassword}
            />
            <TouchableOpacity style={styles.primaryBtn} onPress={handleChangePassword} disabled={pwBusy}>
              <Text style={styles.primaryBtnText}>{pwBusy ? 'Updating...' : 'Update Password'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setPwModal(false)}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Support Modal */}
      <Modal visible={supportModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Contact Support</Text>
            <Text style={styles.modalLabel}>Select a topic:</Text>
            <View style={styles.topicWrap}>
              {SUPPORT_TOPICS.map((t) => (
                <TouchableOpacity
                  key={t}
                  style={[styles.topicChip, topic === t && styles.topicChipActive]}
                  onPress={() => setTopic(t)}
                >
                  <Text style={[styles.topicChipText, topic === t && styles.topicChipTextActive]}>{t}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={[styles.input, { height: 90, textAlignVertical: 'top' }]}
              placeholder="Describe your issue..."
              placeholderTextColor={COLORS.textMuted}
              multiline
              value={supportMessage}
              onChangeText={setSupportMessage}
            />
            <TouchableOpacity style={styles.primaryBtn} onPress={handleSendSupport} disabled={supportBusy}>
              <Text style={styles.primaryBtnText}>{supportBusy ? 'Sending...' : 'Send Request'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setSupportModal(false)}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg, paddingHorizontal: 16 },
  header: { paddingTop: 8, paddingBottom: 14 },
  eyebrow: { color: COLORS.accent, fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  heading: { color: COLORS.text, fontSize: 28, fontWeight: '900', letterSpacing: -0.6 },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 14,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: COLORS.accentDim,
    borderWidth: 1,
    borderColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: COLORS.accent, fontSize: 20, fontWeight: '900' },
  name: { color: COLORS.text, fontSize: 18, fontWeight: '800' },
  handle: { color: COLORS.textMuted, fontSize: 13, marginTop: 2 },
  verifiedBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  verifiedText: { color: COLORS.accent, fontSize: 12, fontWeight: '700' },
  tabRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  tabBtnActive: { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  tabText: { color: COLORS.textMuted, fontSize: 12, fontWeight: '700' },
  tabTextActive: { color: '#14121f' },
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 14,
    marginTop: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyText: { color: COLORS.textMuted, fontSize: 13, textAlign: 'center', paddingVertical: 12 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  itemTitle: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  itemSub: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  priceText: { color: COLORS.accent, fontSize: 14, fontWeight: '800' },
  trashBtn: { padding: 6 },
  infoCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    paddingHorizontal: 16,
    marginTop: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  actionLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  actionLabel: { color: COLORS.text, fontSize: 15, fontWeight: '600' },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 20,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 69, 58, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 69, 58, 0.3)',
  },
  logoutText: { color: COLORS.danger, fontWeight: '800', fontSize: 15 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modalTitle: { color: COLORS.text, fontSize: 19, fontWeight: '800', marginBottom: 12 },
  modalLabel: { color: COLORS.textMuted, fontSize: 12, marginBottom: 8 },
  input: {
    backgroundColor: COLORS.bg,
    color: COLORS.text,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  topicWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  topicChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
  topicChipActive: { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  topicChipText: { color: COLORS.textMuted, fontSize: 11, fontWeight: '700' },
  topicChipTextActive: { color: '#14121f' },
  primaryBtn: {
    backgroundColor: COLORS.accent,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryBtnText: { color: '#14121f', fontWeight: '800', fontSize: 15 },
  cancelBtn: { paddingVertical: 10, alignItems: 'center', marginTop: 4 },
  cancelBtnText: { color: COLORS.textMuted, fontSize: 14 },
});
