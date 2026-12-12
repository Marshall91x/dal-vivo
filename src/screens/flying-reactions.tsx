import { useEffect, useState } from "react";
import { Animated, useWindowDimensions, View } from "react-native";

import {
  reactionBatchMs,
  reactionEmojis,
  type ReactionEmoji,
} from "../reactions";
import type { TalkBackend } from "../talk-backend";

export const maxFlights = 40;
const baseFlightMs = 3000;

type Flight = {
  id: number;
  emoji: ReactionEmoji;
  x: number;
  delay: number;
  duration: number;
};

// The big screen's overlay (DV-08). Its own state, so a reaction never re-renders results, QR or
// buttons. Each flight is removed by a timer set when it arrives, not by the animation: a
// re-render can never cut it short, and nothing is kept after it lands.
export function FlyingReactions({ backend }: { backend: TalkBackend }) {
  const [flights, setFlights] = useState<Flight[]>([]);
  useEffect(() => {
    let nextId = 0;
    let inFlight = 0;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const stop = backend.listenReactions((counts) => {
      const arrived: Flight[] = [];
      for (const emoji of reactionEmojis) {
        const n = counts[emoji] ?? 0;
        for (let i = 0; i < n; i++) {
          arrived.push({
            id: nextId++,
            emoji,
            x: Math.random(),
            // Staggered across the batch interval, with small variations in length.
            delay: Math.random() * reactionBatchMs,
            duration: baseFlightMs * (0.8 + Math.random() * 0.4),
          });
        }
      }
      const accepted = arrived.slice(0, maxFlights - inFlight);
      if (accepted.length === 0) return;
      inFlight += accepted.length;
      for (const flight of accepted) {
        const timer = setTimeout(() => {
          timers.delete(timer);
          inFlight--;
          setFlights((now) => now.filter((f) => f.id !== flight.id));
        }, flight.delay + flight.duration);
        timers.add(timer);
      }
      setFlights((current) => [...current, ...accepted]);
    });
    return () => {
      stop();
      timers.forEach(clearTimeout);
    };
  }, [backend]);
  return (
    <View pointerEvents="none" className="absolute inset-0 overflow-hidden">
      {flights.map((flight) => (
        <FlyingEmoji key={flight.id} flight={flight} />
      ))}
    </View>
  );
}

function FlyingEmoji({ flight }: { flight: Flight }) {
  const { width, height } = useWindowDimensions();
  const [progress] = useState(() => new Animated.Value(0));
  // Started once per flight: later renders reuse the same value and never restart it.
  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      delay: flight.delay,
      duration: flight.duration,
      useNativeDriver: false,
    }).start();
  }, [progress, flight]);
  return (
    <Animated.Text
      testID="flying-reaction"
      style={{
        position: "absolute",
        bottom: 0,
        left: flight.x * Math.max(0, width - 48),
        fontSize: 40,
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
      {flight.emoji}
    </Animated.Text>
  );
}
