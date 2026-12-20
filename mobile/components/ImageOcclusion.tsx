import React, { useState } from 'react';
import {
  View,
  Image,
  StyleSheet,
  LayoutChangeEvent,
  GestureResponderEvent,
} from 'react-native';
import Svg, { Polygon, Rect } from 'react-native-svg';
import { useColorScheme } from 'nativewind';
import { OcclusionBox } from '../types';
import { palette } from '../constants/theme';

interface Props {
  imageUri: string;
  imageWidth: number;
  imageHeight: number;
  polygons?: string[];
  boxes?: OcclusionBox[];
  onBoxesChange?: (boxes: OcclusionBox[]) => void;
  isDrawingEnabled?: boolean;
}

function generateUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

const ImageOcclusion: React.FC<Props> = ({
  imageUri,
  imageWidth,
  imageHeight,
  polygons = [],
  boxes = [],
  onBoxesChange,
  isDrawingEnabled = false,
}) => {
  const [layoutSize, setLayoutSize] = useState({ width: 0, height: 0 });
  const [startPoint, setStartPoint] = useState<{ x: number; y: number } | null>(null);
  const [drawingBox, setDrawingBox] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const { colorScheme } = useColorScheme();
  const mode = colorScheme === "dark" ? "dark" : "light";
  const warningColor = palette.warning[mode];
  const dangerColor = palette.danger[mode];
  const canvasBg = palette.canvas[mode];
  const controlRadius = palette.control.radius;

if (!imageUri || imageWidth === 0 || imageHeight === 0) {
    return null;
  }

const aspectRatio = imageWidth / imageHeight;

const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setLayoutSize({ width, height });
  };

const handleTouchStart = (event: GestureResponderEvent) => {
    if (!isDrawingEnabled || layoutSize.width === 0) return;
    const { locationX, locationY } = event.nativeEvent;
    setStartPoint({ x: locationX, y: locationY });
    setDrawingBox({ x: locationX, y: locationY, width: 0, height: 0 });
  };

const handleTouchMove = (event: GestureResponderEvent) => {
    if (!isDrawingEnabled || !startPoint) return;
    const { locationX, locationY } = event.nativeEvent;
    setDrawingBox({
      x: Math.min(startPoint.x, locationX),
      y: Math.min(startPoint.y, locationY),
      width: Math.abs(locationX - startPoint.x),
      height: Math.abs(locationY - startPoint.y),
    });
  };

const handleTouchEnd = () => {
    if (!isDrawingEnabled || !drawingBox || drawingBox.width < 5 || drawingBox.height < 5) {
      setStartPoint(null);
      setDrawingBox(null);
      return;
    }

const scaleX = imageWidth / layoutSize.width;
    const scaleY = imageHeight / layoutSize.height;

const newBox: OcclusionBox = {
      id: generateUUID(),
      x: drawingBox.x * scaleX,
      y: drawingBox.y * scaleY,
      width: drawingBox.width * scaleX,
      height: drawingBox.height * scaleY,
    };

if (onBoxesChange) {
      onBoxesChange([...boxes, newBox]);
    }

setStartPoint(null);
    setDrawingBox(null);
  };

return (
    <View
      onLayout={onLayout}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      style={[
        styles.container,
        { aspectRatio, backgroundColor: canvasBg, borderRadius: controlRadius },
      ]}
    >
      <Image
        source={{ uri: imageUri }}
        style={StyleSheet.absoluteFill}
        resizeMode="contain"
      />

<View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg
          width="100%"
          height="100%"
          viewBox={`0 0 ${imageWidth} ${imageHeight}`}
          preserveAspectRatio="xMidYMid meet"
        >
          {}
          {polygons.map((points, index) => (
            <Polygon
              key={`poly-${index}`}
              points={points}
              fill={`${warningColor}B8`}
              stroke={warningColor}
              strokeWidth="2"
            />
          ))}

{}
          {boxes.map((box) => (
            <Rect
              key={box.id}
              x={box.x}
              y={box.y}
              width={box.width}
              height={box.height}
              fill={`${warningColor}B8`}
              stroke={warningColor}
              strokeWidth="2"
            />
          ))}
        </Svg>
      </View>

{}
      {isDrawingEnabled && drawingBox && (
        <View
          style={{
            position: 'absolute',
            left: drawingBox.x,
            top: drawingBox.y,
            width: drawingBox.width,
            height: drawingBox.height,
            borderWidth: 2,
            borderColor: dangerColor,
            backgroundColor: `${dangerColor}4D`,
          }}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    overflow: 'hidden',
    position: 'relative',
  },
});

export default ImageOcclusion;
