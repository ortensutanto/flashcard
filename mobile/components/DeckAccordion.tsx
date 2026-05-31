import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Deck, Card } from '../types';
import { Link } from 'expo-router';

interface DeckAccordionProps {
  deck: Deck;
  cards: Card[];
}

export const DeckAccordion: React.FC<DeckAccordionProps> = ({ deck, cards }) => {
  const [isOpen, setIsOpen] = useState(false);

  const getFSRSStateLabel = (state: number) => {
    switch (state) {
      case 0: return { label: 'New', color: 'bg-emerald-100 text-emerald-800' };
      case 1: return { label: 'Learning', color: 'bg-amber-100 text-amber-800' };
      case 2: return { label: 'Review', color: 'bg-blue-100 text-blue-800' };
      case 3: return { label: 'Relearning', color: 'bg-rose-100 text-rose-800' };
      default: return { label: 'New', color: 'bg-gray-100 text-gray-800' };
    }
  };

  const getCardFrontPreview = (card: Card) => {
    if (card.cardType === 'Question and Answer') {
      return (card.payload as any).front || 'No front text';
    } else if (card.cardType === 'Cloze Deletion') {
      return (card.payload as any).text || 'No cloze text';
    } else if (card.cardType === 'Image Occlusion') {
      return `Image Occlusion (${(card.payload as any).boxes?.length || 0} boxes)`;
    }
    return 'Unknown type';
  };

  return (
    <View className="bg-white rounded-2xl mb-4 shadow-sm border border-gray-100 overflow-hidden">
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => setIsOpen(!isOpen)}
        className="flex-row justify-between items-center p-5 bg-gray-50/50"
      >
        <View className="flex-1 pr-4">
          <Text className="text-gray-900 text-lg font-bold" numberOfLines={1}>
            {deck.title}
          </Text>
          <Text className="text-gray-500 text-xs font-semibold mt-1">
            {cards.length} {cards.length === 1 ? 'card' : 'cards'}
          </Text>
        </View>
        <Ionicons
          name={isOpen ? 'chevron-up-circle' : 'chevron-down-circle'}
          size={24}
          color="#1e40af"
        />
      </TouchableOpacity>

      {isOpen && (
        <View className="p-4 border-t border-gray-100 bg-white">
          {cards.length === 0 ? (
            <View className="py-6 items-center justify-center">
              <Text className="text-gray-400 text-sm font-medium mb-3">No cards in this deck yet</Text>
              <Link
                href={{ pathname: '/create-card2', params: { deckId: deck.title } }}
                asChild
              >
                <TouchableOpacity className="bg-blue-50 px-4 py-2 rounded-xl">
                  <Text className="text-blue-800 font-bold text-xs">+ Add First Card</Text>
                </TouchableOpacity>
              </Link>
            </View>
          ) : (
            <View className="space-y-3">
              {cards.map((card) => {
                const fsrs = getFSRSStateLabel(card.state);
                return (
                  <View
                    key={card.id}
                    className="p-3 bg-gray-50 rounded-xl border border-gray-100/80 flex-row justify-between items-center mb-2"
                  >
                    <View className="flex-1 pr-3">
                      <Text className="text-gray-800 text-sm font-semibold" numberOfLines={1}>
                        {getCardFrontPreview(card)}
                      </Text>
                      <Text className="text-gray-400 text-[10px] font-bold mt-1 uppercase tracking-wider">
                        {card.cardType}
                      </Text>
                    </View>
                    <View className="items-end">
                      <View className={`px-2 py-0.5 rounded-full ${fsrs.color}`}>
                        <Text className="text-[10px] font-extrabold">{fsrs.label}</Text>
                      </View>
                      <Text className="text-gray-400 text-[10px] mt-1 font-semibold">
                        Due: {new Date(card.due).toLocaleDateString()}
                      </Text>
                    </View>
                  </View>
                );
              })}

              <View className="pt-2 flex-row justify-end gap-3">
                <Link
                  href={{ pathname: '/review' as any, params: { deckId: deck.id, deckTitle: deck.title } }}
                  asChild
                >
                  <TouchableOpacity className="bg-emerald-600 px-4 py-2.5 rounded-xl flex-row items-center gap-1.5">
                    <Ionicons name="play-circle" size={16} color="white" />
                    <Text className="text-white font-extrabold text-xs">Study Now</Text>
                  </TouchableOpacity>
                </Link>
                <Link
                  href={{ pathname: '/create-card2', params: { deckId: deck.title } }}
                  asChild
                >
                  <TouchableOpacity className="bg-blue-800 px-4 py-2.5 rounded-xl flex-row items-center gap-1.5">
                    <Ionicons name="add-circle" size={16} color="white" />
                    <Text className="text-white font-extrabold text-xs">Add Card</Text>
                  </TouchableOpacity>
                </Link>
              </View>
            </View>
          )}
        </View>
      )}
    </View>
  );
};
