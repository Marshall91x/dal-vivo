import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Text, View } from "react-native";

import type { Reaction } from "../reactions";

const flightMs = 3000;

type Flight = { id: number; emoji: Reaction; left: number };

// Reactions fly up a narrow strip on the right edge, so they never cover the results (DV-08).
// Each lives only for its animation: nothing is kept.
export function useFlyingReactions() {
  const [flights, setFlights] = useState<Flight[]>([]);
  const next = useRef(0);
  const add = useCallback((emoji: Reaction) => {
    const id = next.current++;
    setFlights((all) => [...all, { id, emoji, left: Math.random() * 60 }]);
    setTimeout(
      () => setFlights((all) => all.filter((f) => f.id !== id)),
      flightMs,
    );
  }, []);
  const overlay = (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      className="absolute bottom-0 right-0 top-0 w-24 overflow-hidden"
    >
      {flights.map((f) => (
        <Flying key={f.id} flight={f} />
      ))}
    </View>
  );
  return { add, overlay };
}

function Flying({ flight }: { flight: Flight }) {
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: flightMs,
      useNativeDriver: false,
    }).start();
  }, [progress]);
  return (
    <Animated.View
      style={{
        position: "absolute",
        bottom: 0,
        left: flight.left,
        opacity: progress.interpolate({
          inputRange: [0, 0.7, 1],
          outputRange: [1, 1, 0],
        }),
        transform: [
          {
            translateY: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [0, -600],
            }),
          },
        ],
      }}
    >
      <Text className="text-5xl">{flight.emoji}</Text>
    </Animated.View>
  );
}
