import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useIsFocused } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { API_BASE } from '../config';
import { COLORS } from '../styles';
import { useCart } from '../context/CartContext';

export default function ScanScreen() {
  const isFocused = useIsFocused();
  const { addToCart } = useCart();
  const [permission, requestPermission] = useCameraPermissions();
  const [figures, setFigures] = useState([]);
  const [scannedCode, setScannedCode] = useState(null);
  const [matchedFigure, setMatchedFigure] = useState(null);

  useEffect(() => {
    fetch(`${API_BASE}/api/figures`)
      .then((r) => r.json())
      .then((d) => Array.isArray(d) && setFigures(d))
      .catch(() => {});
  }, []);

  const handleScan = ({ data }) => {
    if (scannedCode) return;
    setScannedCode(data);
    const q = String(data).trim().toLowerCase();
    const match = figures.find(
      (f) =>
        String(f.barcode || '').toLowerCase() === q ||
        String(f._id || '').toLowerCase() === q ||
        (f.name || '').toLowerCase().includes(q)
    );
    setMatchedFigure(match || null);
  };

  const resetScan = () => {
    setScannedCode(null);
    setMatchedFigure(null);
  };

  if (!permission) {
    return <View style={styles.container} />;
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.center}>
        <Ionicons name="scan-outline" size={56} color={COLORS.accent} />
        <Text style={styles.permTitle}>Enable Camera</Text>
        <Text style={styles.permSub}>
          Scan collectible barcodes or QR codes to check prices and add to your cart.
        </Text>
        <TouchableOpacity style={styles.primaryBtn} onPress={requestPermission}>
          <Text style={styles.primaryBtnText}>Allow Camera Access</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.container}>
      {isFocused && (
        <CameraView
          style={StyleSheet.absoluteFillObject}
          facing="back"
          barcodeScannerSettings={{
            barcodeTypes: ['qr', 'ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39'],
          }}
          onBarcodeScanned={scannedCode ? undefined : handleScan}
        />
      )}

      <SafeAreaView style={styles.overlay} pointerEvents="box-none">
        <View style={styles.topPill}>
          <Text style={styles.topPillText}>Align barcode inside the frame</Text>
        </View>

        <View style={styles.frame} />

        {scannedCode ? (
          <View style={styles.resultCard}>
            <Text style={styles.resultLabel}>SCANNED CODE</Text>
            <Text style={styles.resultCode}>{scannedCode}</Text>
            {matchedFigure ? (
              <>
                <Text style={styles.matchName}>{matchedFigure.name}</Text>
                <Text style={styles.matchPrice}>
                  ${Number(matchedFigure.price || 0).toFixed(2)} · {matchedFigure.manufacturer}
                </Text>
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={() => {
                    addToCart(matchedFigure);
                    resetScan();
                  }}
                >
                  <Text style={styles.primaryBtnText}>Add to Cart</Text>
                </TouchableOpacity>
              </>
            ) : (
              <Text style={styles.noMatch}>No matching figurine found in catalog.</Text>
            )}
            <TouchableOpacity style={styles.scanAgainBtn} onPress={resetScan}>
              <Text style={styles.scanAgainText}>Scan Another</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={{ height: 40 }} />
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  center: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  permTitle: { color: COLORS.text, fontSize: 22, fontWeight: '800', marginTop: 16 },
  permSub: { color: COLORS.textMuted, textAlign: 'center', marginTop: 8, marginBottom: 24 },
  overlay: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
  },
  topPill: {
    backgroundColor: 'rgba(9,9,11,0.75)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  topPillText: { color: COLORS.text, fontWeight: '600', fontSize: 13 },
  frame: {
    width: 250,
    height: 250,
    borderRadius: 24,
    borderWidth: 2.5,
    borderColor: COLORS.accent,
    backgroundColor: 'transparent',
  },
  resultCard: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  resultLabel: { color: COLORS.accent, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  resultCode: { color: COLORS.textMuted, fontSize: 13, marginBottom: 8 },
  matchName: { color: COLORS.text, fontSize: 18, fontWeight: '800' },
  matchPrice: { color: COLORS.textMuted, fontSize: 14, marginBottom: 14 },
  noMatch: { color: COLORS.textMuted, marginBottom: 12 },
  primaryBtn: {
    backgroundColor: COLORS.accent,
    paddingVertical: 13,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#000', fontWeight: '800', fontSize: 15 },
  scanAgainBtn: { paddingVertical: 12, alignItems: 'center' },
  scanAgainText: { color: COLORS.text, fontWeight: '600' },
});