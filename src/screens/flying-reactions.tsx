import { memo, useCallback, useEffect, useState } from 'react';
import { Animated, Text, View } from 'react-native';

import { batchMs, reactionEmojis, type ReactionEmoji } from '../reactions';
import type { TalkBackend } from '../talk-backend';

export const maxFlying = 40;
const baseFlightMs = 3000;

type Flyer = {
  id: number;
  emoji: ReactionEmoji;
  left: number;
  durationMs: number;
};

// The big screen's emojis (DV-08), in their own component: a reaction re-renders only this layer,
// never the results, the QR or the commands. Memoized so the console's renders never reach it.
export const FlyingReactions = memo(function FlyingReactions({
  backend,
}: {
  backend: TalkBackend;
}) {
  const [flyers, setFlyers] = useState<Flyer[]>([]);
  useEffect(() => {
    let nextId = 0;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const launch = (emoji: ReactionEmoji) =>
      setFlyers((current) =>
        // Above the cap the new one is dropped, the ones in flight finish.
        current.length >= maxFlying
          ? current
          : [
              ...current,
              {
                id: nextId++,
                emoji,
                left: Math.random() * 80,
                durationMs: baseFlightMs + Math.random() * 1000,
              },
            ],
      );
    const stop = backend.listenReactions((counts) => {
      const emojis = reactionEmojis.flatMap((emoji) =>
        Array<ReactionEmoji>(counts[emoji] ?? 0).fill(emoji),
      );
      // N taps fly as N emojis staggered across the batch window.
      emojis.forEach((emoji, i) => {
        const timer = setTimeout(
          () => {
            timers.delete(timer);
            launch(emoji);
          },
          (i * batchMs) / emojis.length,
        );
        timers.add(timer);
      });
    });
    return () => {
      stop();
      timers.forEach(clearTimeout);
    };
  }, [backend]);

  // Stable, so a new flyer never re-renders (or restarts) the ones in flight.
  const land = useCallback(
    (id: number) => setFlyers((current) => current.filter((f) => f.id !== id)),
    [],
  );
  return (
    // A strip on the right edge, outside the centered results; touches go through it.
    <View pointerEvents="none" className="absolute bottom-0 right-0 top-0 w-48 overflow-hidden">
      {flyers.map((flyer) => (
        <FlyingEmoji key={flyer.id} flyer={flyer} onLand={land} />
      ))}
    </View>
  );
});

// Memoized and started once on mount: a re-render never stops or restarts a flight.
const FlyingEmoji = memo(function FlyingEmoji({
  flyer,
  onLand,
}: {
  flyer: Flyer;
  onLand: (id: number) => void;
}) {
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const flight = Animated.timing(progress, {
      toValue: 1,
      duration: flyer.durationMs,
      useNativeDriver: false,
    });
    // Removed only when the flight really ends, never when it is interrupted.
    flight.start(({ finished }) => finished && onLand(flyer.id));
    return () => flight.stop();
  }, [flyer, progress, onLand]);
  return (
    <Animated.View
      testID="flying-reaction"
      style={{
        position: 'absolute',
        bottom: 0,
        left: `${flyer.left}%`,
        opacity: progress.interpolate({
          inputRange: [0, 0.7, 1],
          outputRange: [1, 1, 0],
        }),
        transform: [
          {
            translateY: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [0, -700],
            }),
          },
        ],
      }}
    >
      <Text className="text-5xl">{flyer.emoji}</Text>
    </Animated.View>
  );
});
