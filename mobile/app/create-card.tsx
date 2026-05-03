import { Stack } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, TouchableOpacity, View, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import Fontisto from '@expo/vector-icons/Fontisto';
import FormInput from '../components/form-input'
import "../global.css"

const EmptyPage = () => {
  const [deck, setDeck] = useState('Deck 1');

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen
      options={{
        headerRight: () => (
          <View className='flex flex-row items-center gap-1.5'>
            <TouchableOpacity onPress={handlePreview}>
              <Fontisto name="eye" size={24} color="black" />
            </TouchableOpacity>
            <TouchableOpacity onPress={handleSave}>
              <Ionicons name="checkmark-sharp" size={24} color="black" />
            </TouchableOpacity>
          </View>
        )
      }}
      />
      <View style={styles.content}>
        <FormInput 
          label="Deck" 
          value={deck}
          onChangeText={setDeck}
          placeholder="Enter deck name"
        />
      </View>
    </SafeAreaView>
  );
};

const handleSave = () => {
  console.log("Saved");
}

const handlePreview = () => {
  console.log("Preview");
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff', // Or your preferred background color
  },
  content: {
    flex: 1,
  },
  headerButtonContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
    marginRight: 5
  },
});

export default EmptyPage;
