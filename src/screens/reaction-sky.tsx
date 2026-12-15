import { memo, useCallback, useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, useWindowDimensions } from "react-native";

import type { ReactionBatch, ReactionEmoji } from "../reactions";
import type { TalkBackend } from "../talk-backend";

export const maxFlights = 40;
// The N emojis of one message spread over this window.
const staggerMs = 500;
export const baseFlightMs = 3000;

type Flight = {
  id: number;
  emoji: ReactionEmoji;
  left: number;
  durationMs: number;
};

// The big screen's flying emojis (DV-08). Its own component and state: a reaction never re-renders
// the results, QR or commands; pointerEvents none keeps the commands clickable underneath.
export const ReactionSky = memo(function ReactionSky({
  backend,
}: {
  backend: TalkBackend;
}) {
  const [flights, setFlights] = useState<Flight[]>([]);
  const nextId = useRef(0);

  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const launch = (emoji: ReactionEmoji) => {
      const flight: Flight = {
        id: nextId.current++,
        emoji,
        left: Math.random() * 95,
        durationMs: baseFlightMs + Math.random() * 1000,
      };
      // Over the cap the new ones are dropped, so the screen stays readable.
      setFlights((current) =>
        current.length >= maxFlights ? current : [...current, flight],
      );
    };
    const stop = backend.listenReactions((batch: ReactionBatch) => {
      const emojis = (
        Object.entries(batch) as [ReactionEmoji, number][]
      ).flatMap(([emoji, count]) => Array<ReactionEmoji>(count).fill(emoji));
      emojis.forEach((emoji, i) => {
        const timer = setTimeout(
          () => {
            timers.delete(timer);
            launch(emoji);
          },
          (i * staggerMs) / emojis.length,
        );
        timers.add(timer);
      });
    });
    return () => {
      stop();
      timers.forEach(clearTimeout);
    };
  }, [backend]);

  const land = useCallback(
    (id: number) =>
      setFlights((current) => current.filter((flight) => flight.id !== id)),
    [],
  );

  return (
    <Animated.View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {flights.map((flight) => (
        <FlyingEmoji key={flight.id} flight={flight} onLand={land} />
      ))}
    </Animated.View>
  );
});

// Keyed by id and started once on mount: re-renders never stop or restart a flight.
const FlyingEmoji = memo(function FlyingEmoji({
  flight,
  onLand,
}: {
  flight: Flight;
  onLand: (id: number) => void;
}) {
  const { height } = useWindowDimensions();
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: flight.durationMs,
      useNativeDriver: false,
    }).start(({ finished }) => {
      // Only a completed flight is removed: an interrupted one must not vanish mid-air.
      if (finished) onLand(flight.id);
    });
  }, [progress, flight, onLand]);
  return (
    <Animated.Text
      testID="flying-reaction"
      aria-hidden
      style={{
        position: "absolute",
        bottom: 0,
        left: `${flight.left}%`,
        fontSize: 48,
        opacity: progress.interpolate({
          inputRange: [0, 0.8, 1],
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
});
