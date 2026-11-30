import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { API_BASE, resolveImage } from '../config';
import { COLORS } from '../styles';
import { useCart } from '../context/CartContext';

const CATEGORIES = ['All', 'Anime', 'Marvel', 'DC', 'Mecha', 'Video Games', 'Retro'];
const SORTS = [
  { key: 'name', label: 'A–Z' },
  { key: 'priceAsc', label: 'Price ↑' },
  { key: 'priceDesc', label: 'Price ↓' },
];

function ProductThumb({ uri }) {
  const [failed, setFailed] = useState(false);
  if (!uri || failed) {
    return (
      <View style={styles.thumbPlaceholder}>
        <Ionicons name="cube-outline" size={32} color={COLORS.textMuted} />
      </View>
    );
  }
  return (
    <Image
      source={{ uri }}
      style={styles.thumb}
      resizeMode="cover"
      onError={() => setFailed(true)}
    />
  );
}

export default function ShopScreen({ user }) {
  const { addToCart } = useCart();
  const [figures, setFigures] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [sortIndex, setSortIndex] = useState(0);
  const [justAdded, setJustAdded] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/figures`);
        const data = await res.json();
        if (!cancelled && res.ok && Array.isArray(data)) {
          setFigures(data);
        }
      } catch (e) {}
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = figures.filter((f) => {
      const catMatch =
        category === 'All' ||
        (f.category || '').toLowerCase() === category.toLowerCase();
      const textMatch =
        !q ||
        (f.name || '').toLowerCase().includes(q) ||
        (f.manufacturer || '').toLowerCase().includes(q);
      return catMatch && textMatch;
    });
    const key = SORTS[sortIndex].key;
    return [...filtered].sort((a, b) => {
      if (key === 'priceAsc') return (a.price || 0) - (b.price || 0);
      if (key === 'priceDesc') return (b.price || 0) - (a.price || 0);
      return (a.name || '').localeCompare(b.name || '');
    });
  }, [figures, query, category, sortIndex]);

  const handleAdd = (item) => {
    addToCart(item);
    setJustAdded(item._id);
    setTimeout(() => setJustAdded((cur) => (cur === item._id ? null : cur)), 900);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>SECRET SHOP</Text>
          <Text style={styles.heading}>Marketplace</Text>
        </View>
        <TouchableOpacity
          style={styles.sortPill}
          onPress={() => setSortIndex((sortIndex + 1) % SORTS.length)}
        >
          <Ionicons name="swap-vertical" size={14} color={COLORS.accent} />
          <Text style={styles.sortText}>{SORTS[sortIndex].label}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={COLORS.textMuted} />
        <TextInput
          style={styles.searchInput}
          value={query}
          onChangeText={setQuery}
          placeholder="Search figurines, brands..."
          placeholderTextColor={COLORS.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => setQuery('')}>
            <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      <View style={{ height: 44 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <TouchableOpacity
                key={cat}
                onPress={() => setCategory(cat)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 60 }} size="large" color={COLORS.accent} />
      ) : (
        <FlatList
          data={visible}
          numColumns={2}
          keyExtractor={(item, i) => String(item._id || i)}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <Text style={styles.empty}>No collectibles match your filter.</Text>
          }
          renderItem={({ item }) => {
            const added = justAdded === item._id;
            return (
              <View style={styles.card}>
                <ProductThumb uri={resolveImage(item.imageUrl || item.image)} />
                <View style={styles.cardBody}>
                  <Text style={styles.brand} numberOfLines={1}>
                    {(item.manufacturer || 'Collectible').toUpperCase()}
                  </Text>
                  <Text style={styles.name} numberOfLines={2}>
                    {item.name}
                  </Text>
                  <View style={styles.priceRow}>
                    <View>
                      <Text style={styles.priceLabel}>Lowest Ask</Text>
                      <Text style={styles.price}>
                        ${Number(item.price || 0).toFixed(2)}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={[styles.addBtn, added && styles.addBtnDone]}
                      onPress={() => handleAdd(item)}
                    >
                      <Ionicons
                        name={added ? 'checkmark' : 'add'}
                        size={18}
                        color="#000"
                      />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  eyebrow: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  heading: {
    color: COLORS.text,
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  sortPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  sortText: { color: COLORS.text, fontSize: 12, fontWeight: '700' },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginHorizontal: 16,
    paddingHorizontal: 12,
    borderRadius: 12,
    height: 44,
    gap: 8,
  },
  searchInput: { flex: 1, color: COLORS.text, fontSize: 15 },
  chipsRow: { paddingHorizontal: 16, alignItems: 'center', gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  chipText: { color: COLORS.textMuted, fontSize: 13, fontWeight: '700' },
  chipTextActive: { color: '#000' },
  listContent: { padding: 12, paddingBottom: 24 },
  row: { justifyContent: 'space-between', marginBottom: 12 },
  card: {
    width: '48.5%',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  thumb: { width: '100%', height: 140, backgroundColor: COLORS.surfaceLight },
  thumbPlaceholder: {
    width: '100%',
    height: 140,
    backgroundColor: COLORS.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: { padding: 12 },
  brand: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 3,
  },
  name: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
    minHeight: 36,
    marginBottom: 10,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  priceLabel: { color: COLORS.textMuted, fontSize: 10 },
  price: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  addBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnDone: { backgroundColor: '#FFFFFF' },
  empty: { color: COLORS.textMuted, textAlign: 'center', marginTop: 48, fontSize: 15 },
});