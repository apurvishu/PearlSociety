import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

interface PearlMarkProps {
  size?: number;
}

/**
 * Vector Pearl Society 3D-beveled crest matching public/assets/pearl-society-icon.svg.
 */
export function PearlMark({ size = 48 }: PearlMarkProps) {
  return (
    <View
      style={{ width: size, height: size }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={size} height={size} viewBox="0 0 100 100" fill="none">
        <Defs>
          <LinearGradient id="psSocietyGrad" x1="10" y1="6" x2="91" y2="96" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#6E9278" />
            <Stop offset="0.53" stopColor="#3D6C5C" />
            <Stop offset="1" stopColor="#234A43" />
          </LinearGradient>
          <LinearGradient id="psPearlGrad" x1="35" y1="39" x2="64" y2="72" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FFFDF5" />
            <Stop offset="0.65" stopColor="#F2E8CE" />
            <Stop offset="1" stopColor="#D8C99F" />
          </LinearGradient>
          <LinearGradient id="psRimGrad" x1="8" y1="7" x2="92" y2="91" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FDFBF6" stopOpacity="0.48" />
            <Stop offset="1" stopColor="#8FA58A" stopOpacity="0.16" />
          </LinearGradient>
        </Defs>

        {/* Subtle 3D drop shadow */}
        <Rect x="10" y="11" width="84" height="84" rx="27" fill="#0D1D18" fillOpacity="0.32" />
        {/* Beveled society tile */}
        <Rect
          x="8"
          y="7"
          width="84"
          height="84"
          rx="27"
          fill="url(#psSocietyGrad)"
          stroke="url(#psRimGrad)"
          strokeWidth="1.6"
        />
        {/* Roofline & arches */}
        <Path
          d="M23 67V43.5L50 23l27 20.5V67"
          stroke="#F4F0E3"
          strokeOpacity="0.86"
          strokeWidth="3.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M32 65V48l9-7 9 7v17M50 65V46l9-7 9 7v19"
          stroke="#D8C99F"
          strokeOpacity="0.86"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M20 71h60"
          stroke="#E7DDBF"
          strokeOpacity="0.6"
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* 3D Pearl medallion */}
        <Circle cx="50" cy="58" r="14" fill="url(#psPearlGrad)" stroke="#FFFDF5" strokeWidth="1.5" />
        <Path
          d="m43.8 58.2 4.1 4.1 8.5-9"
          stroke="#376954"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Gold accent star */}
        <Circle cx="68.5" cy="29.5" r="3" fill="#E8D5A5" />
      </Svg>
    </View>
  );
}
