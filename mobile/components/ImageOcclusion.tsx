// components/ImageOcclusion.tsx
// Mendukung kotak dari AI (biru) + gambar manual (kuning).

import React, { useState, useRef } from 'react';
import {
  View,
  Image,
  StyleSheet,
  PanResponder,
  Text,
  TouchableOpacity,
} from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import { OcclusionBox } from '../hooks/useImageOcclusion';

interface Props {
  imageUri: string;
  /** Dimensi ASLI gambar dari ImagePicker (untuk scaling SVG viewBox) */
  imageWidth: number;
  imageHeight: number;
  /** Kotak yang di-generate AI, di-inject dari parent (create-card) */
  aiBoxes?: OcclusionBox[];
  /** true = mode gambar manual aktif */
  isDrawingEnabled?: boolean;
  /** Tampilkan label teks dari AI di atas kotak */
  showLabels?: boolean;
  /** Dipanggil setiap kali daftar kotak berubah (AI + manual) */
  onBoxesChange?: (boxes: OcclusionBox[]) => void;
}

const ImageOcclusion: React.FC<Props> = ({
  imageUri,
  imageWidth,
  imageHeight,
  aiBoxes = [],
  isDrawingEnabled = false,
  showLabels = true,
  onBoxesChange,
}) => {
  const [manualBoxes, setManualBoxes] = useState<OcclusionBox[]>([]);
  const [currentBox, setCurrentBox] = useState<Partial<OcclusionBox> | null>(null);
  const [layout, setLayout] = useState({ width: 1, height: 1 });

  // Skala tampilan → piksel asli (diperlukan agar koordinat dari PanResponder
  // yang berbasis piksel TAMPILAN dikonversi ke koordinat SVG viewBox asli)
  const scaleX = imageWidth / layout.width;
  const scaleY = imageHeight / layout.height;

  // Kirim gabungan kotak ke parent setiap kali berubah
  const notifyParent = (manual: OcclusionBox[]) => {
    onBoxesChange?.([...aiBoxes, ...manual]);
  };

  // ── PanResponder untuk gambar manual ──────────────────────────────────────
  const panRef = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => isDrawingEnabled,
      onMoveShouldSetPanResponder: () => isDrawingEnabled,

      onPanResponderGrant: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        setCurrentBox({
          id: `manual_${Date.now()}`,
          x: locationX * scaleX,
          y: locationY * scaleY,
          width: 0,
          height: 0,
        });
      },

      onPanResponderMove: (evt) => {
        setCurrentBox(prev => {
          if (!prev) return null;
          const { locationX, locationY } = evt.nativeEvent;
          return {
            ...prev,
            width: locationX * scaleX - prev.x!,
            height: locationY * scaleY - prev.y!,
          };
        });
      },

      onPanResponderRelease: () => {
        setCurrentBox(prev => {
          if (prev && Math.abs(prev.width!) > 5 && Math.abs(prev.height!) > 5) {
            const normalized: OcclusionBox = {
              id: prev.id!,
              x: prev.width! < 0 ? prev.x! + prev.width! : prev.x!,
              y: prev.height! < 0 ? prev.y! + prev.height! : prev.y!,
              width: Math.abs(prev.width!),
              height: Math.abs(prev.height!),
            };
            setManualBoxes(old => {
              const updated = [...old, normalized];
              notifyParent(updated);
              return updated;
            });
          }
          return null;
        });
      },
    })
  ).current;

  const clearManual = () => {
    setManualBoxes([]);
    notifyParent([]);
  };

  // Hitung current preview dalam koordinat asli
  const previewX = currentBox
    ? (currentBox.width! < 0 ? currentBox.x! + currentBox.width! : currentBox.x!)
    : 0;
  const previewY = currentBox
    ? (currentBox.height! < 0 ? currentBox.y! + currentBox.height! : currentBox.y!)
    : 0;

  return (
    <View style={styles.container}>
      <View
        style={styles.imageWrapper}
        onLayout={e => setLayout(e.nativeEvent.layout)}
      >
        <Image
          source={{ uri: imageUri }}
          style={styles.image}
          resizeMode="contain"
        />

        {/* SVG overlay — koordinat viewBox = piksel asli gambar */}
        <View
          style={styles.overlay}
          {...(isDrawingEnabled ? panRef.panHandlers : {})}
        >
          <Svg
            width="100%"
            height="100%"
            viewBox={`0 0 ${imageWidth} ${imageHeight}`}
            preserveAspectRatio="xMidYMid meet"
          >
            {/* Kotak dari AI — warna biru */}
            {aiBoxes.map(box => (
              <React.Fragment key={box.id}>
                <Rect
                  x={box.x} y={box.y}
                  width={box.width} height={box.height}
                  fill="rgba(30,64,175,0.72)"
                  stroke="#1e40af"
                  strokeWidth="1.5"
                  rx="3"
                />
                {showLabels && box.label && (
                  <SvgText
                    x={box.x + 5} y={box.y + 15}
                    fill="white" fontSize="11" fontWeight="bold"
                  >
                    {box.label}
                  </SvgText>
                )}
              </React.Fragment>
            ))}

            {/* Kotak manual — warna kuning */}
            {manualBoxes.map(box => (
              <Rect
                key={box.id}
                x={box.x} y={box.y}
                width={box.width} height={box.height}
                fill="rgba(234,179,8,0.7)"
                stroke="#ca8a04"
                strokeWidth="1.5"
                rx="3"
              />
            ))}

            {/* Preview kotak saat sedang digambar */}
            {currentBox && (
              <Rect
                x={previewX} y={previewY}
                width={Math.abs(currentBox.width || 0)}
                height={Math.abs(currentBox.height || 0)}
                fill="rgba(234,179,8,0.25)"
                stroke="#ca8a04"
                strokeDasharray="6,4"
                strokeWidth="1.5"
              />
            )}
          </Svg>
        </View>
      </View>

      {/* Info bar di bawah gambar */}
      <View style={styles.infoBar}>
        <Text style={styles.infoText}>
          {aiBoxes.length > 0 && (
            <Text style={styles.aiLabel}>● {aiBoxes.length} AI  </Text>
          )}
          {manualBoxes.length > 0 && (
            <Text style={styles.manualLabel}>● {manualBoxes.length} Manual</Text>
          )}
          {aiBoxes.length === 0 && manualBoxes.length === 0 && (
            <Text style={styles.emptyLabel}>Belum ada kotak occlusion</Text>
          )}
        </Text>

        {manualBoxes.length > 0 && (
          <TouchableOpacity onPress={clearManual}>
            <Text style={styles.clearBtn}>Hapus Manual</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#f9fafb',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  imageWrapper: {
    width: '100%',
    minHeight: 200,
    position: 'relative',
    backgroundColor: '#111',
  },
  image: {
    width: '100%',
    height: '100%',
    minHeight: 200,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
  },
  infoBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#f9fafb',
  },
  infoText: { fontSize: 12 },
  aiLabel: { color: '#1e40af', fontWeight: '600' },
  manualLabel: { color: '#ca8a04', fontWeight: '600' },
  emptyLabel: { color: '#9ca3af' },
  clearBtn: { fontSize: 12, color: '#ef4444', fontWeight: '500' },
});

export default ImageOcclusion;
