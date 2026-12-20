import React from 'react';
import { StyleSheet, View, Image, Dimensions } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { palette } from '../constants/theme';

const { width, height } = Dimensions.get('window');

const ImageOverlayPage = () => {
  return (
    <View style={styles.container}>
      {}
      <Image
        source={{ uri: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb' }}
        style={styles.backgroundImage}
        resizeMode="cover"
      />

{}
      <View style={styles.svgOverlay}>
        <Svg height="100%" width="100%" viewBox="0 0 100 100">
          {}
          <Circle
            cx="50"
            cy="50"
            r="20"
            stroke={palette.text.emphasis.dark}
            strokeWidth="2"
            fill={`${palette.text.emphasis.dark}4D`}
          />
          {}
          <Path
            d="M50 25 L58 40 L75 40 L62 50 L67 65 L50 55 L33 65 L38 50 L25 40 L42 40 Z"
            fill={palette.primary.dark}
          />
        </Svg>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: palette.canvas.dark,
  },
  backgroundImage: {
    width: width,
    height: height,
  },
  svgOverlay: {

...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
});

export default ImageOverlayPage;