import React from 'react';
import {
  View,
  Image,
  StyleSheet,
} from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

interface Props {
  imageUri: string;
  /** Dimensi ASLI gambar (untuk scaling SVG viewBox) */
  imageWidth: number;
  imageHeight: number;
  /** Polygons dari backend: ["x1,y1 x2,y2 ...", ...] */
  polygons?: string[];
}

const ImageOcclusion: React.FC<Props> = ({
  imageUri,
  imageWidth,
  imageHeight,
  polygons = [],
}) => {
  if (!imageUri || imageWidth === 0 || imageHeight === 0) {
    return null;
  }

  const aspectRatio = imageWidth / imageHeight;

  return (
    <View style={[styles.container, { aspectRatio }]}>
      <Image
        source={{ uri: imageUri }}
        style={StyleSheet.absoluteFill}
        resizeMode="contain"
      />

      <View style={StyleSheet.absoluteFill}>
        <Svg
          width="100%"
          height="100%"
          viewBox={`0 0 ${imageWidth} ${imageHeight}`}
          preserveAspectRatio="xMidYMid meet"
        >
          {polygons.map((points, index) => (
            <Polygon
              key={index}
              points={points}
              fill="rgba(30,64,175,0.72)"
              stroke="#1e40af"
              strokeWidth="2"
            />
          ))}
        </Svg>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    backgroundColor: '#111',
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
  },
});

export default ImageOcclusion;
