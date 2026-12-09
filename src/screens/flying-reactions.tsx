import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Text, useWindowDimensions, View } from 'react-native';

import type { Reaction } from '../reactions';
import type { TalkBackend } from '../talk-backend';

const flightMs = 3000;

type Flying = { id: number; reaction: Reaction; lane: number };

// Reactions rise along the right edge and fade, away from the centered results (DV-08). Each one
// is dropped from state when its flight ends: nothing is kept.
export function FlyingReactions({ backend }: { backend: TalkBackend }) {
  const [flying, setFlying] = useState<Flying[]>([]);
  const nextId = useRef(0);

  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const stop = backend.listenReactions((reaction) => {
      const id = nextId.current++;
      setFlying((current) => [...current, { id, reaction, lane: id % 3 }]);
      const timer = setTimeout(() => {
        timers.delete(timer);
        setFlying((current) => current.filter((item) => item.id !== id));
      }, flightMs);
      timers.add(timer);
    });
    return () => {
      stop();
      timers.forEach(clearTimeout);
    };
  }, [backend]);

  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      className="absolute bottom-0 right-0 top-0 w-40"
    >
      {flying.map((item) => (
        <FlyingEmoji key={item.id} reaction={item.reaction} lane={item.lane} />
      ))}
    </View>
  );
}

function FlyingEmoji({ reaction, lane }: { reaction: Reaction; lane: number }) {
  const { height } = useWindowDimensions();
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: flightMs,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false,
    }).start();
  }, [progress]);
  return (
    <Animated.View
      style={{
        position: 'absolute',
        bottom: 0,
        right: lane * 44,
        opacity: progress.interpolate({
          inputRange: [0, 0.7, 1],
          outputRange: [1, 1, 0],
        }),
        transform: [
          {
            translateY: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [0, -height],
            }),
          },
        ],
      }}
    >
      <Text className="text-5xl">{reaction}</Text>
    </Animated.View>
  );
}
