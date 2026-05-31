import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Modal,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Deck, Card } from '../types';
import { getDecksLocal, createDeckLocal } from '../db/helpers/decks';
import { getCardsLocal } from '../db/helpers/cards';
import { DeckAccordion } from '../components/DeckAccordion';
import { useFocusEffect } from 'expo-router';

export default function HomeScreen() {
  const db = useSQLiteContext();
  const [decks, setDecks] = useState<Deck[]>([]);
  const [cards, setCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);

  // New deck creation state
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [newDeckTitle, setNewDeckTitle] = useState('');
  const [creating, setCreating] = useState(false);

  // Fetch all data from local SQLite
  const fetchData = async () => {
    try {
      const fetchedDecks = await getDecksLocal(db);
      const fetchedCards = await getCardsLocal(db);

      // If no decks exist yet, auto-create a default "Deck 1" for standard UX
      if (fetchedDecks.length === 0) {
        const defaultDeck = await createDeckLocal(db, 'Deck 1');
        setDecks([defaultDeck]);
      } else {
        setDecks(fetchedDecks);
      }

      setCards(fetchedCards);
    } catch (e) {
      console.error('Error fetching SQLite data:', e);
    } finally {
      setLoading(false);
    }
  };

  // Refetch data every time the screen is focused (handles returning from Create Card)
  useFocusEffect(
    React.useCallback(() => {
      fetchData();
    }, [db])
  );

  const handleCreateDeck = async () => {
    if (!newDeckTitle.trim()) {
      Alert.alert('Empty Title', 'Please enter a name for the new deck.');
      return;
    }

    setCreating(true);
    try {
      await createDeckLocal(db, newDeckTitle.trim());
      setNewDeckTitle('');
      setIsModalVisible(false);
      await fetchData();
    } catch (e) {
      Alert.alert('Error', 'Failed to create new deck.');
    } finally {
      setCreating(false);
    }
  };

  // Group cards by their parent deckId (or deck name string matching)
  const getCardsForDeck = (deck: Deck) => {
    return cards.filter(
      (card) => card.deckId === deck.id || card.deckId === deck.title
    );
  };

  const totalCardsCount = cards.length;

  return (
    <SafeAreaView className="flex-1 bg-gray-50" edges={['top', 'left', 'right']}>
      {/* Premium Header */}
      <View className="px-6 pt-4 pb-6 bg-white border-b border-gray-100 shadow-xs">
        <Text className="text-gray-400 text-xs font-bold uppercase tracking-widest">
          Flashcard App
        </Text>
        <View className="flex-row justify-between items-center mt-1">
          <Text className="text-blue-900 text-3xl font-black">My Decks</Text>
          <View className="bg-blue-50 px-3 py-1.5 rounded-full flex-row items-center gap-1">
            <Ionicons name="card" size={14} color="#1e40af" />
            <Text className="text-blue-800 font-extrabold text-xs">
              {totalCardsCount} {totalCardsCount === 1 ? 'card' : 'cards'}
            </Text>
          </View>
        </View>
      </View>

      {/* Main Content Area */}
      {loading ? (
        <View className="flex-1 justify-center items-center">
          <ActivityIndicator size="large" color="#1e40af" />
          <Text className="text-gray-400 text-sm mt-3 font-semibold">
            Loading your database...
          </Text>
        </View>
      ) : (
        <ScrollView
          className="flex-1 px-6 pt-6"
          contentContainerStyle={{ paddingBottom: 100 }}
          showsVerticalScrollIndicator={false}
        >
          {decks.map((deck) => (
            <DeckAccordion
              key={deck.id}
              deck={deck}
              cards={getCardsForDeck(deck)}
            />
          ))}
        </ScrollView>
      )}

      {/* Modern Fixed Bottom Bar */}
      <View className="absolute bottom-0 left-0 right-0 h-24 bg-white/90 border-t border-gray-200/80 px-8 flex-row justify-center items-center shadow-lg">
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setIsModalVisible(true)}
          className="w-14 h-14 bg-blue-800 rounded-full justify-center items-center shadow-md border-4 border-white transform -translate-y-2"
        >
          <Ionicons name="add" size={32} color="white" />
        </TouchableOpacity>
      </View>

      {/* Interactive Deck Creation Modal */}
      <Modal visible={isModalVisible} transparent animationType="slide">
        <View className="flex-1 bg-black/40 justify-end">
          <View className="bg-white rounded-t-[32px] p-6 shadow-2xl">
            <View className="w-12 h-1 bg-gray-200 rounded-full align-self-center mb-6 mx-auto" />
            <Text className="text-blue-900 text-2xl font-black mb-1">
              Create New Deck
            </Text>
            <Text className="text-gray-400 text-sm font-semibold mb-6">
              Enter a name to group your study cards.
            </Text>

            <TextInput
              className="bg-gray-50 border border-gray-200 rounded-2xl p-4 text-base text-gray-800 font-medium mb-6"
              placeholder="e.g., Anatomy, Japanese N5, Biology"
              placeholderTextColor="#9ca3af"
              value={newDeckTitle}
              onChangeText={setNewDeckTitle}
              autoFocus
            />

            <View className="flex-row gap-4 mb-6">
              <TouchableOpacity
                onPress={() => {
                  setNewDeckTitle('');
                  setIsModalVisible(false);
                }}
                className="flex-1 bg-gray-100 py-4 rounded-2xl items-center"
              >
                <Text className="text-gray-600 font-extrabold">Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleCreateDeck}
                disabled={creating}
                className="flex-1 bg-blue-800 py-4 rounded-2xl items-center shadow-sm"
              >
                {creating ? (
                  <ActivityIndicator color="white" size="small" />
                ) : (
                  <Text className="text-white font-extrabold">Create</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}