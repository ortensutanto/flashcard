/*
import { Text, View } from "react-native";

export default function Index() {
  return (
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <Text>Edit app/index.tsx to edit this screen.</Text>
    </View>
  );
}
*/
import { Link } from 'expo-router';
import React from 'react';
import { StyleSheet, View, Image, Dimensions, Text } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

const { width, height } = Dimensions.get('window');

const ImageOverlayPage = () => {
  return (
    <View style={styles.container}>
      <Link href="/create-card">Create Card </Link>
      <Text style={{ color: 'black', fontSize: 20 }}>Split</Text>
      <Link href="/create-card2">Create Card2 </Link>
    </View>

  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  backgroundImage: {
    width: width,
    height: height,
  },
  svgOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent', // Ensure the background is clear
  },
});

export default ImageOverlayPage;
