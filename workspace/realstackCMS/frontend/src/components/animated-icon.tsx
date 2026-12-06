import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, Keyframe } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { keyframe, logoKeyframe, glowKeyframe, nativeStyles } from './animated-icon-styles';

const DURATION = 600;
export function AnimatedSplashOverlay() {
  const [animate, setAnimate] = useState(false);
  const [visible, setVisible] = useState(true);
  if (!visible) return null;
  const splashKeyframe = new Keyframe({
    0: {
      transform: [{ scale: 1 }],
      opacity: 1,
    },
    20: {
      opacity: 1,
    },
    70: {
      opacity: 0,
      easing: Easing.elastic(0.7),
    },
    100: {
      opacity: 0,
      transform: [{ scale: 1 }],
      easing: Easing.elastic(0.7),
    },
  });
  const image = <Image style={nativeStyles.image} source={require('@/assets/images/expo-logo.png')} />;
  return animate ? (
    <Animated.View
      entering={splashKeyframe.duration(DURATION).withCallback((finished) => {
        'worklet';
        if (finished) {
          scheduleOnRN(setVisible, false);
        }
      })}
      style={nativeStyles.splashOverlay}>
      {image}
    </Animated.View>
  ) : (
    <View
      onLayout={() => {
        SplashScreen.hideAsync().finally(() => {
          setAnimate(true);
        });
      }}
      style={nativeStyles.splashOverlay}>
      {image}
    </View>
  );
}
export function AnimatedIcon() {
  return (
    <View style={nativeStyles.iconContainer}>
      <Animated.View entering={glowKeyframe.duration(60 * 1000 * 4)} style={nativeStyles.glow}>
        <Image style={nativeStyles.glow} source={require('@/assets/images/logo-glow.png')} />
      </Animated.View>
      <Animated.View entering={keyframe.duration(DURATION)} style={nativeStyles.background} />
      <Animated.View style={nativeStyles.imageContainer} entering={logoKeyframe.duration(DURATION)}>
        <Image style={nativeStyles.image} source={require('@/assets/images/expo-logo.png')} />
      </Animated.View>
    </View>
  );
}
