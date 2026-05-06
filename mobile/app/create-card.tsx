// app/create-card.tsx
// Perubahan dari versi lama:
//  1. Import useImageOcclusion + ImageOcclusion component
//  2. State baru: originalImageSize, aiBoxes, currentBoxes, isGenerating, isSaving
//  3. handleAiGenerate → panggil generateBoxes() untuk mode Image Occlusion
//  4. handleSave (tombol ✓) → panggil saveCard()
//  5. renderFront Image Occlusion → pakai <ImageOcclusion> bukan SVG inline
//  6. Modal AI diberi placeholder text sesuai mode

import { Stack } from 'expo-router';
import React, { useState, useRef } from 'react';
import {
  StyleSheet,
  TouchableOpacity,
  View,
  Text,
  TextInput,
  Dimensions,
  PanResponder,
  ScrollView,
  Modal,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import Fontisto from '@expo/vector-icons/Fontisto';
import Entypo from '@expo/vector-icons/Entypo';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as ImagePicker from 'expo-image-picker';
import * as ContextMenu from 'zeego/context-menu';
import FormInput from '../components/form-input';

// ── TAMBAHAN BARU ──
import ImageOcclusion from '../components/ImageOcclusion';
import { useImageOcclusion, OcclusionBox } from '../hooks/useImageOcclusion';

import "../global.css";

const { width: SCREEN_WIDTH } = Dimensions.get('window');
type CardMode = 'Question and Answer' | 'Cloze Deletion' | 'Image Occlusion';

const CreateCardPage = () => {
  const [deck, setDeck] = useState('Deck 1');
  const [mode, setMode] = useState<CardMode>('Question and Answer');

  // QnA State
  const [qnaFront, setQnaFront] = useState('');
  const [qnaBack, setQnaBack] = useState('');

  // Cloze State
  const [clozeText, setClozeText] = useState('');
  const [clozeSelection, setClozeSelection] = useState({ start: 0, end: 0 });
  const [clozeCount, setClozeCount] = useState(1);

  // Image Occlusion State
  const [imageUri, setImageUri] = useState<string | null>(null);
  // ── TAMBAHAN: simpan dimensi asli untuk viewBox SVG yang akurat
  const [originalImageSize, setOriginalImageSize] = useState({ width: 1, height: 1 });
  // ── TAMBAHAN: kotak dari AI
  const [aiBoxes, setAiBoxes] = useState<OcclusionBox[]>([]);
  // ── TAMBAHAN: gabungan AI + manual, dikirim dari komponen ImageOcclusion
  const [currentBoxes, setCurrentBoxes] = useState<OcclusionBox[]>([]);
  const [isDrawingMode, setIsDrawingMode] = useState(false);

  // Accordion State
  const [isFrontExpanded, setIsFrontExpanded] = useState(true);
  const [isBackExpanded, setIsBackExpanded] = useState(true);

  // AI Modal State
  const [isAiModalVisible, setIsAiModalVisible] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');

  // ── TAMBAHAN: hook untuk AI + database
  const { generateBoxes, saveCard, isGenerating, isSaving, error, clearError } =
    useImageOcclusion();

  // ── Pick Image ────────────────────────────────────────────────────────────
  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false, // false agar koordinat tidak geser
      quality: 1,
    });
    if (!result.canceled) {
      const asset = result.assets[0];
      setImageUri(asset.uri);
      // ── TAMBAHAN: simpan dimensi asli
      setOriginalImageSize({ width: asset.width, height: asset.height });
      setAiBoxes([]);
      setCurrentBoxes([]);
    }
  };

  // ── Cloze ─────────────────────────────────────────────────────────────────
  const handleClozeAction = () => {
    const { start, end } = clozeSelection;
    if (start === end) return;
    const before = clozeText.substring(0, start);
    const selected = clozeText.substring(start, end);
    const after = clozeText.substring(end);
    setClozeText(`${before}{{c${clozeCount}::${selected}}}${after}`);
    setClozeCount(clozeCount + 1);
  };

  // ── AI Generate ───────────────────────────────────────────────────────────
  // ── DIUBAH: sekarang memanggil generateBoxes() untuk Image Occlusion
  const handleAiGenerate = async () => {
    if (!aiPrompt.trim()) {
      Alert.alert('Prompt kosong', 'Masukkan deskripsi elemen yang ingin disembunyikan.');
      return;
    }

    setIsAiModalVisible(false);

    if (mode === 'Image Occlusion') {
      if (!imageUri) {
        Alert.alert('Gambar belum dipilih', 'Pilih gambar terlebih dahulu, lalu generate AI.');
        return;
      }
      try {
        const boxes = await generateBoxes(
          imageUri,
          aiPrompt,
          originalImageSize.width,
          originalImageSize.height,
        );
        setAiBoxes(boxes);
        if (boxes.length === 0) {
          Alert.alert('Tidak ada hasil', 'AI tidak menemukan elemen yang sesuai dengan prompt Anda.');
        }
      } catch (e: any) {
        Alert.alert('Gagal Generate', e.message || 'Terjadi kesalahan.');
      }
    } else {
      // TODO: implementasi generate teks untuk QnA / Cloze
      console.log('AI Text Gen:', aiPrompt);
    }
  };

  // ── Save ──────────────────────────────────────────────────────────────────
  // ── TAMBAHAN: tombol ✓ sekarang menyimpan ke database
  const handleSave = async () => {
    if (mode === 'Image Occlusion') {
      if (!imageUri) { Alert.alert('Gambar belum dipilih'); return; }
      if (currentBoxes.length === 0) {
        Alert.alert('Belum ada kotak', 'Generate dengan AI atau gambar kotak manual terlebih dahulu.');
        return;
      }
      try {
        await saveCard({
          deckId: deck,
          imageUri,
          imageWidth: originalImageSize.width,
          imageHeight: originalImageSize.height,
          boxes: currentBoxes,
          prompt: aiPrompt,
        });
        Alert.alert('Tersimpan!', 'Kartu Image Occlusion berhasil disimpan.');
      } catch (e: any) {
        Alert.alert('Gagal Menyimpan', e.message);
      }
    } else {
      // TODO: simpan QnA / Cloze
      console.log('Save QnA/Cloze');
    }
  };

  // ── Render Front ──────────────────────────────────────────────────────────
  const renderFront = () => {
    const title =
      mode === 'Image Occlusion' ? 'Front (Image)' :
      mode === 'Cloze Deletion'  ? 'Front (Text)'  : 'Front';

    return (
      <View className="bg-white rounded-2xl mb-4 shadow-xl border border-gray-50 overflow-hidden">
        <TouchableOpacity
          onPress={() => setIsFrontExpanded(!isFrontExpanded)}
          className="flex-row justify-between items-center p-5"
          activeOpacity={0.7}
        >
          <Text className="text-blue-900 text-xl font-bold">{title}</Text>
          <View className="flex-row items-center gap-3">
            {mode === 'Image Occlusion' && (
              <TouchableOpacity onPress={pickImage} className="bg-blue-100 p-2 rounded-lg">
                <Ionicons name="image" size={20} color="#1e40af" />
              </TouchableOpacity>
            )}
            <Entypo name={isFrontExpanded ? 'chevron-up' : 'chevron-down'} size={24} color="black" />
          </View>
        </TouchableOpacity>

        {isFrontExpanded && (
          <View className="px-5 pb-5">

            {/* QnA */}
            {mode === 'Question and Answer' && (
              <TextInput
                multiline
                className="text-lg text-gray-800 min-h-[100px]"
                placeholder="Enter question..."
                value={qnaFront}
                onChangeText={setQnaFront}
              />
            )}

            {/* Cloze */}
            {mode === 'Cloze Deletion' && (
              <ContextMenu.Root>
                <ContextMenu.Trigger>
                  <View>
                    <TextInput
                      multiline
                      className="text-lg text-gray-800 min-h-[150px]"
                      placeholder="Enter text..."
                      value={clozeText}
                      onChangeText={setClozeText}
                      onSelectionChange={e => setClozeSelection(e.nativeEvent.selection)}
                      selectionColor="#1e40af"
                    />
                  </View>
                </ContextMenu.Trigger>
                <ContextMenu.Content>
                  <ContextMenu.Item key="cloze" onSelect={handleClozeAction}>
                    <ContextMenu.ItemTitle>Cloze ({`{{c${clozeCount}}}`})</ContextMenu.ItemTitle>
                  </ContextMenu.Item>
                </ContextMenu.Content>
              </ContextMenu.Root>
            )}

            {/* ── Image Occlusion ── DIUBAH: pakai komponen ImageOcclusion */}
            {mode === 'Image Occlusion' && (
              <>
                {!imageUri ? (
                  /* Placeholder — sama persis dengan tampilan di screenshot */
                  <TouchableOpacity
                    onPress={pickImage}
                    className="h-40 border-2 border-dashed border-gray-300 rounded-xl flex items-center justify-center"
                  >
                    <Text className="text-gray-400">Select Image</Text>
                  </TouchableOpacity>
                ) : (
                  <>
                    {/* Komponen ImageOcclusion */}
                    <ImageOcclusion
                      imageUri={imageUri}
                      imageWidth={originalImageSize.width}
                      imageHeight={originalImageSize.height}
                      aiBoxes={aiBoxes}
                      isDrawingEnabled={isDrawingMode}
                      showLabels={true}
                      onBoxesChange={setCurrentBoxes}
                    />

                    {/* Loading saat generate */}
                    {isGenerating && (
                      <View className="flex-row items-center justify-center mt-3 gap-2">
                        <ActivityIndicator color="#1e40af" />
                        <Text className="text-blue-800 font-medium text-sm">
                          AI sedang menganalisis gambar...
                        </Text>
                      </View>
                    )}

                    {/* Info boxes dari AI */}
                    {!isGenerating && aiBoxes.length > 0 && (
                      <View className="mt-3 bg-blue-50 rounded-xl p-3">
                        <Text className="text-blue-800 font-semibold text-sm">
                          ✓ {aiBoxes.length} kotak occlusion dari AI
                        </Text>
                        <Text className="text-blue-500 text-xs mt-0.5" numberOfLines={1}>
                          Prompt: "{aiPrompt}"
                        </Text>
                        <TouchableOpacity
                          onPress={() => { setAiBoxes([]); setCurrentBoxes([]); }}
                          className="mt-1"
                        >
                          <Text className="text-red-400 text-xs">Hapus kotak AI</Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {/* Error banner */}
                    {error && (
                      <View className="mt-3 bg-red-50 border border-red-200 rounded-xl p-3 flex-row justify-between items-center">
                        <Text className="text-red-600 text-sm flex-1">{error}</Text>
                        <TouchableOpacity onPress={clearError}>
                          <Ionicons name="close" size={16} color="#dc2626" />
                        </TouchableOpacity>
                      </View>
                    )}
                  </>
                )}
              </>
            )}
          </View>
        )}
      </View>
    );
  };

  // ── Render Back ───────────────────────────────────────────────────────────
  const renderBack = () => {
    if (mode === 'Cloze Deletion') return null;
    // Image Occlusion tidak butuh "Back" section
    if (mode === 'Image Occlusion') return null;

    return (
      <View className="bg-white rounded-2xl mb-10 shadow-xl border border-gray-50 overflow-hidden">
        <TouchableOpacity
          onPress={() => setIsBackExpanded(!isBackExpanded)}
          className="flex-row justify-between items-center p-5"
          activeOpacity={0.7}
        >
          <Text className="text-blue-900 text-xl font-bold">Back</Text>
          <Entypo name={isBackExpanded ? 'chevron-up' : 'chevron-down'} size={24} color="black" />
        </TouchableOpacity>
        {isBackExpanded && (
          <View className="px-5 pb-5">
            <TextInput
              multiline
              className="text-lg text-gray-800 min-h-[100px]"
              placeholder="Enter answer..."
              value={qnaBack}
              onChangeText={setQnaBack}
            />
          </View>
        )}
      </View>
    );
  };

  // ── Main Render ───────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.container} edges={['bottom', 'left', 'right']}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <View className="flex flex-row items-center gap-1.5">
              <TouchableOpacity onPress={() => console.log('Preview')}>
                <Fontisto name="eye" size={24} color="black" />
              </TouchableOpacity>
              {/* ── DIUBAH: tombol ✓ sekarang memanggil handleSave() */}
              <TouchableOpacity onPress={handleSave} disabled={isSaving}>
                {isSaving
                  ? <ActivityIndicator size="small" color="#1e40af" />
                  : <Ionicons name="checkmark-sharp" size={24} color="black" />
                }
              </TouchableOpacity>
            </View>
          ),
        }}
      />

      <ScrollView className="flex-1 px-4 pt-4" showsVerticalScrollIndicator={false}>
        <FormInput label="Deck" value={deck} onChangeText={setDeck} placeholder="Deck name" />

        {/* Pilihan Mode */}
        <View className="mb-6">
          <Text className="text-blue-900 text-xs font-bold mb-1.5">Type</Text>
          <View className="bg-gray-100 rounded-xl overflow-hidden">
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row p-1">
              {(['Question and Answer', 'Cloze Deletion', 'Image Occlusion'] as CardMode[]).map((m) => (
                <TouchableOpacity
                  key={m}
                  onPress={() => { setMode(m); setIsDrawingMode(false); }}
                  className={`px-4 py-2 rounded-lg mr-2 ${mode === m ? 'bg-blue-800' : 'bg-transparent'}`}
                >
                  <Text className={`font-semibold ${mode === m ? 'text-white' : 'text-gray-500'}`}>{m}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>

        {/* Tombol AI Generate — sama persis dengan screenshot */}
        <TouchableOpacity
          className="bg-blue-800 flex-row items-center justify-center py-4 rounded-xl mt-2 mb-6"
          onPress={() => { clearError(); setIsAiModalVisible(true); }}
          disabled={isGenerating}
        >
          {isGenerating
            ? <ActivityIndicator color="white" />
            : <Ionicons name="sparkles" size={24} color="white" />
          }
          <Text className="text-white font-bold ml-2 text-lg">
            {isGenerating ? 'Generating...' : 'Generate With AI'}
          </Text>
        </TouchableOpacity>

        {renderFront()}
        {renderBack()}
        <View className="h-20" />
      </ScrollView>

      {/* Bottom Toolbar untuk Image Occlusion — sama dengan versi lama */}
      {mode === 'Image Occlusion' && !!imageUri && (
        <View className="absolute bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-6 py-4 flex-row items-center justify-center gap-8 shadow-lg">
          {/* Toggle drawing mode */}
          <TouchableOpacity
            onPress={() => setIsDrawingMode(!isDrawingMode)}
            className={`p-3 rounded-xl ${isDrawingMode ? 'bg-blue-800' : 'bg-gray-100'}`}
          >
            <MaterialCommunityIcons
              name="rectangle-outline"
              size={28}
              color={isDrawingMode ? 'white' : 'black'}
            />
          </TouchableOpacity>

          {/* Hapus semua */}
          <TouchableOpacity
            onPress={() => {
              Alert.alert('Hapus Semua?', 'Semua kotak occlusion akan dihapus.', [
                { text: 'Batal', style: 'cancel' },
                {
                  text: 'Hapus', style: 'destructive',
                  onPress: () => { setAiBoxes([]); setCurrentBoxes([]); },
                },
              ]);
            }}
            className="p-3 rounded-xl bg-gray-100"
          >
            <Ionicons name="trash" size={28} color="red" />
          </TouchableOpacity>
        </View>
      )}

      {/* ── AI Modal — sama persis dengan screenshot (judul "AI Generate", input "Prompt") */}
      <Modal visible={isAiModalVisible} transparent animationType="fade">
        <View className="flex-1 bg-black/50 justify-center items-center px-6">
          <View className="bg-white w-full rounded-3xl p-6">
            <Text className="text-blue-900 text-2xl font-bold mb-6 text-center">AI Generate</Text>

            {/* Placeholder prompt berbeda sesuai mode */}
            <FormInput
              label="Prompt"
              value={aiPrompt}
              onChangeText={setAiPrompt}
              placeholder={
                mode === 'Image Occlusion'
                  ? 'Contoh: sembunyikan semua label organ'
                  : 'Contoh: buat soal tentang fotosintesis'
              }
            />

            {/* Hint khusus Image Occlusion */}
            {mode === 'Image Occlusion' && (
              <Text className="text-gray-400 text-xs mt-1 mb-2">
                AI akan menutupi elemen yang Anda sebutkan pada gambar.
              </Text>
            )}

            <View className="flex-row justify-end gap-4 mt-4">
              <TouchableOpacity onPress={() => setIsAiModalVisible(false)}>
                <Text className="text-gray-500 font-medium py-2 px-4">Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleAiGenerate}
                disabled={!aiPrompt.trim()}
                className={`px-8 py-2 rounded-xl ${aiPrompt.trim() ? 'bg-blue-800' : 'bg-blue-300'}`}
              >
                <Text className="text-white font-bold">OK</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({ container: { flex: 1, backgroundColor: '#fff' } });
export default CreateCardPage;
