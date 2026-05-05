import { Stack } from 'expo-router';
import React, { useState, useRef } from 'react';
import { StyleSheet, TouchableOpacity, View, Text, TextInput, Image, Dimensions, PanResponder, ScrollView, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import Fontisto from '@expo/vector-icons/Fontisto';
import FormInput from '../components/form-input'
import Entypo from '@expo/vector-icons/Entypo';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as ImagePicker from 'expo-image-picker';
import Svg, { Rect } from 'react-native-svg';
import * as ContextMenu from 'zeego/context-menu';
import "../global.css"

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type CardMode = 'Question and Answer' | 'Cloze Deletion' | 'Image Occlusion';

interface Rectangle {
  x: number;
  y: number;
  width: number;
  height: number;
  id: string;
}

const CreateCardPage = () => {
  // Temporary State
  const [deck, setDeck] = useState('Deck 1');
  const [mode, setMode] = useState<CardMode>('Question and Answer');
  
  const [qnaFront, setQnaFront] = useState('');
  const [qnaBack, setQnaBack] = useState('');
  
  const [clozeText, setClozeText] = useState('');
  const [clozeSelection, setClozeSelection] = useState({ start: 0, end: 0 });
  const [clozeCount, setClozeCount] = useState(1);
  
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [rectangles, setRectangles] = useState<Rectangle[]>([]);
  const [currentRectangle, setCurrentRectangle] = useState<Rectangle | null>(null);
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [isDrawingMode, setIsDrawingMode] = useState(false);

  const [isFrontExpanded, setIsFrontExpanded] = useState(true);
  const [isBackExpanded, setIsBackExpanded] = useState(true);

  const [isAiModalVisible, setIsAiModalVisible] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiAttachment, setAiAttachment] = useState<string | null>(null);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => mode === 'Image Occlusion' && !!imageUri && isDrawingMode,
      onPanResponderGrant: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        setCurrentRectangle({
          x: locationX,
          y: locationY,
          width: 0,
          height: 0,
          id: Math.random().toString(36).substr(2, 9),
        });
      },
      onPanResponderMove: (evt) => {
        if (!currentRectangle) return;
        const { locationX, locationY } = evt.nativeEvent;
        setCurrentRectangle({
          ...currentRectangle,
          width: locationX - currentRectangle.x,
          height: locationY - currentRectangle.y,
        });
      },
      onPanResponderRelease: () => {
        if (currentRectangle && Math.abs(currentRectangle.width) > 5 && Math.abs(currentRectangle.height) > 5) {
          const normalized = {
            ...currentRectangle,
            x: currentRectangle.width < 0 ? currentRectangle.x + currentRectangle.width : currentRectangle.x,
            y: currentRectangle.height < 0 ? currentRectangle.y + currentRectangle.height : currentRectangle.y,
            width: Math.abs(currentRectangle.width),
            height: Math.abs(currentRectangle.height),
          };
          setRectangles([...rectangles, normalized]);
        }
        setCurrentRectangle(null);
      },
    })
  ).current;

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 1,
    });

    if (!result.canceled) {
      setImageUri(result.assets[0].uri);
      const containerWidth = SCREEN_WIDTH - 40;
      const scale = containerWidth / result.assets[0].width;
      setImageSize({
        width: containerWidth,
        height: result.assets[0].height * scale,
      });
      setRectangles([]);
    }
  };

  const handleClozeAction = () => {
    const { start, end } = clozeSelection;
    if (start === end) return;

    const before = clozeText.substring(0, start);
    const selected = clozeText.substring(start, end);
    const after = clozeText.substring(end);

    const newText = `${before}{{c${clozeCount}::${selected}}}${after}`;
    setClozeText(newText);
    setClozeCount(clozeCount + 1);
  };

  const handleSelectionChange = (evt: any) => {
    const { start, end } = evt.nativeEvent.selection;
    setClozeSelection({ start, end });
  };

  const handleAiGenerate = () => {
    if (mode === 'Image Occlusion') {
      handleImageOcclusionAi();
    } else {
      handleGeneralAi();
    }
    setIsAiModalVisible(false);
  };

  const handleGeneralAi = () => console.log("AI Text Gen");
  const handleImageOcclusionAi = () => console.log("AI Image Gen");

  const renderFront = () => {
    const title = mode === 'Image Occlusion' ? 'Front (Image)' : mode === 'Cloze Deletion' ? 'Front (Text)' : 'Front';
    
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
            <Entypo name={isFrontExpanded ? "chevron-up" : "chevron-down"} size={24} color="black" />
          </View>
        </TouchableOpacity>

        {isFrontExpanded && (
          <View className="px-5 pb-5">
            {mode === 'Question and Answer' && (
              <TextInput
                multiline
                className="text-lg text-gray-800 min-h-[100px]"
                placeholder="Enter question..."
                value={qnaFront}
                onChangeText={setQnaFront}
              />
            )}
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
                      onSelectionChange={handleSelectionChange}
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
            {mode === 'Image Occlusion' && (
              <>
                {!imageUri ? (
                  <TouchableOpacity 
                    onPress={pickImage}
                    className="h-40 border-2 border-dashed border-gray-300 rounded-xl flex items-center justify-center"
                  >
                    <Text className="text-gray-400">Select Image</Text>
                  </TouchableOpacity>
                ) : (
                  <View 
                    {...panResponder.panHandlers}
                    style={{ width: imageSize.width, height: imageSize.height }}
                    className="overflow-hidden rounded-lg bg-gray-100"
                  >
                    <Image 
                      source={{ uri: imageUri }} 
                      style={{ width: imageSize.width, height: imageSize.height }}
                      resizeMode="contain"
                    />
                    <Svg style={StyleSheet.absoluteFill}>
                      {rectangles.map((r) => (
                        <Rect
                          key={r.id}
                          x={r.x}
                          y={r.y}
                          width={r.width}
                          height={r.height}
                          fill="rgba(30, 64, 175, 0.6)"
                          stroke="#1e40af"
                          strokeWidth="1"
                        />
                      ))}
                      {currentRectangle && (
                        <Rect
                          x={currentRectangle.width < 0 ? currentRectangle.x + currentRectangle.width : currentRectangle.x}
                          y={currentRectangle.height < 0 ? currentRectangle.y + currentRectangle.height : currentRectangle.y}
                          width={Math.abs(currentRectangle.width)}
                          height={Math.abs(currentRectangle.height)}
                          fill="rgba(30, 64, 175, 0.3)"
                          stroke="#1e40af"
                          strokeWidth="1"
                        />
                      )}
                    </Svg>
                  </View>
                )}
              </>
            )}
          </View>
        )}
      </View>
    );
  };

  const renderBack = () => {
    if (mode === 'Cloze Deletion') return null;
    return (
      <View className="bg-white rounded-2xl mb-10 shadow-xl border border-gray-50 overflow-hidden">
        <TouchableOpacity 
          onPress={() => setIsBackExpanded(!isBackExpanded)}
          className="flex-row justify-between items-center p-5"
          activeOpacity={0.7}
        >
          <Text className="text-blue-900 text-xl font-bold">Back</Text>
          <Entypo name={isBackExpanded ? "chevron-up" : "chevron-down"} size={24} color="black" />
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

  return (
    <SafeAreaView style={styles.container} edges={['bottom', 'left', 'right']}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <View className='flex flex-row items-center gap-1.5'>
              <TouchableOpacity onPress={() => console.log("Preview")}>
                <Fontisto name="eye" size={24} color="black" />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => console.log("Saved")}>
                <Ionicons name="checkmark-sharp" size={24} color="black" />
              </TouchableOpacity>
            </View>
          )
        }}
      />
      <ScrollView className="flex-1 px-4 pt-4" showsVerticalScrollIndicator={false}>
        <FormInput label="Deck" value={deck} onChangeText={setDeck} placeholder="Deck name" />
        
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

        <TouchableOpacity 
          className="bg-blue-800 flex-row items-center justify-center py-4 rounded-xl mt-2 mb-6"
          onPress={() => setIsAiModalVisible(true)}
        >
          <Ionicons name="sparkles" size={24} color="white" />
          <Text className="text-white font-bold ml-2 text-lg">Generate With AI</Text>
        </TouchableOpacity>

        {renderFront()}
        {renderBack()}
        <View className="h-20" />
      </ScrollView>

      {(mode === 'Image Occlusion' && !!imageUri) && (
        <View className="absolute bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-6 py-4 flex-row items-center justify-center gap-8 shadow-lg">
          <TouchableOpacity 
            onPress={() => setIsDrawingMode(!isDrawingMode)}
            className={`p-3 rounded-xl ${isDrawingMode ? 'bg-blue-800' : 'bg-gray-100'}`}
          >
            <MaterialCommunityIcons name="rectangle-outline" size={28} color={isDrawingMode ? "white" : "black"} />
          </TouchableOpacity>
          <TouchableOpacity 
            onPress={() => setRectangles([])}
            className="p-3 rounded-xl bg-gray-100"
          >
            <Ionicons name="trash" size={28} color="red" />
          </TouchableOpacity>
        </View>
      )}

      <Modal visible={isAiModalVisible} transparent animationType="fade">
        <View className="flex-1 bg-black/50 justify-center items-center px-6">
          <View className="bg-white w-full rounded-3xl p-6">
            <Text className="text-blue-900 text-2xl font-bold mb-6 text-center">AI Generate</Text>
            <FormInput label="Prompt" value={aiPrompt} onChangeText={setAiPrompt} />
            <View className="flex-row justify-end gap-4 mt-8">
              <TouchableOpacity onPress={() => setIsAiModalVisible(false)}><Text>Cancel</Text></TouchableOpacity>
              <TouchableOpacity onPress={handleAiGenerate} className="bg-blue-800 px-8 py-2 rounded-xl"><Text className="text-white">OK</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({ container: { flex: 1, backgroundColor: '#fff' } });
export default CreateCardPage;