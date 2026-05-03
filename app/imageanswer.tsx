import React from 'react';
import { StyleSheet, View, Image, Dimensions } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

const { width, height } = Dimensions.get('window');

const ImageOverlayPage = () => {
  return (
    <View style={styles.container}>
      {/* 1. The Base Image */}
      <Image
        source={{ uri: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb' }}
        style={styles.backgroundImage}
        resizeMode="cover"
      />

      {/* 2. The SVG Overlay Layer */}
      <View style={styles.svgOverlay}>
        <Svg height="100%" width="100%" viewBox="0 0 100 100">
          {/* A semi-transparent circle in the center */}
          <Circle
            cx="50"
            cy="50"
            r="20"
            stroke="white"
            strokeWidth="2"
            fill="rgba(255, 255, 255, 0.3)"
          />
          {/* A simple star shape */}
          <Path
            d="M50 25 L58 40 L75 40 L62 50 L67 65 L50 55 L33 65 L38 50 L25 40 L42 40 Z"
            fill="gold"
          />
        </Svg>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  backgroundImage: {
    width: width,
    height: height,
  },
  svgOverlay: {
    // This allows the SVG to sit directly on top of the image
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent', // Ensure the background is clear
  },
});

export default ImageOverlayPage;