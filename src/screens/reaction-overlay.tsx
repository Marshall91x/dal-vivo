import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { reactionIntervalMs, type ReactionCounts, type ReactionEmoji } from '../reactions';
import type { TalkBackend } from '../talk-backend';

// Above this many emoji in the air, new ones are dropped: the screen stays readable.
const maxFlying = 40;
const minFlightMs = 3000;
const flightSpreadMs = 1000;
// Horizontal sway, in pixels either way.
const maxDrift = 40;

type Flight = {
  id: number;
  emoji: ReactionEmoji;
  left: string;
  drift: number;
  delay: number;
  duration: number;
};

// The flying emoji (DV-08), in their own component: a reaction redraws only this layer, never the
// results, the QR or the buttons. Nothing is kept once a flight ends.
export const ReactionOverlay = memo(function ReactionOverlay({
  backend,
}: {
  backend: TalkBackend;
}) {
  const [flights, setFlights] = useState<Flight[]>([]);
  const nextId = useRef(0);

  useEffect(
    () =>
      backend.listenReactions((counts) => {
        const incoming = toFlights(counts, () => nextId.current++);
        setFlights((current) => [...current, ...incoming.slice(0, maxFlying - current.length)]);
      }),
    [backend],
  );
  const land = useCallback(
    (id: number) => setFlights((current) => current.filter((flight) => flight.id !== id)),
    [],
  );

  return (
    // Over the whole big screen and on top of everything, but transparent to clicks.
    <View testID="reaction-overlay" style={styles.overlay}>
      {flights.map((flight) => (
        <FlyingEmoji key={flight.id} flight={flight} onLanded={land} />
      ))}
    </View>
  );
});

// One emoji per tap, staggered over the interval a phone groups its taps in, each with its own
// position, sway and speed.
function toFlights(counts: ReactionCounts, newId: () => number): Flight[] {
  const emojis = (Object.entries(counts) as [ReactionEmoji, number][]).flatMap(([emoji, count]) =>
    Array.from({ length: count }, () => emoji),
  );
  return emojis.map((emoji, index) => ({
    id: newId(),
    emoji,
    // Leaves room for the glyph at the right edge.
    left: `${Math.random() * 95}%`,
    drift: (Math.random() * 2 - 1) * maxDrift,
    delay: (index / emojis.length) * reactionIntervalMs,
    duration: minFlightMs + Math.random() * flightSpreadMs,
  }));
}

const FlyingEmoji = memo(function FlyingEmoji({
  flight,
  onLanded,
}: {
  flight: Flight;
  onLanded: (id: number) => void;
}) {
  const [progress] = useState(() => new Animated.Value(0));
  const { height } = useWindowDimensions();

  // Started once per emoji: a redraw never restarts it, and only a finished flight removes it.
  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      delay: flight.delay,
      duration: flight.duration,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false,
    });
    animation.start(({ finished }) => finished && onLanded(flight.id));
    return () => animation.stop();
  }, [progress, flight, onLanded]);

  return (
    <Animated.View
      style={[
        styles.emoji,
        {
          left: flight.left,
          opacity: progress.interpolate({
            inputRange: [0, 0.7, 1],
            outputRange: [1, 1, 0],
          }),
          transform: [
            // From just below the bottom edge to just above the top one.
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [0, -(height + 120)],
              }),
            },
            {
              translateX: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [0, flight.drift],
              }),
            },
          ],
        },
      ]}
    >
      <Text style={styles.glyph}>{flight.emoji}</Text>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10,
    overflow: 'hidden',
    pointerEvents: 'none',
  },
  emoji: { position: 'absolute', bottom: -80 },
  glyph: { fontSize: 56 },
});
