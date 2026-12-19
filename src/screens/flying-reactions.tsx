import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Animated, useWindowDimensions, View } from 'react-native';

import type { ReactionEmoji } from '../reactions';
import type { TalkBackend } from '../talk-backend';

export const maxFlying = 40;
const staggerMs = 500;

type Flying = { id: number; emoji: ReactionEmoji; x: number; durationMs: number };

// Its own component and state: a reaction never re-renders results, QR or commands (DV-08).
export function FlyingReactions({ backend }: { backend: TalkBackend }) {
  const [flying, setFlying] = useState<Flying[]>([]);
  const nextId = useRef(0);

  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const launch = (emoji: ReactionEmoji) =>
      setFlying((current) =>
        current.length >= maxFlying
          ? current
          : [
              ...current,
              {
                id: nextId.current++,
                emoji,
                x: Math.random(),
                durationMs: 2500 + Math.random() * 1000,
              },
            ],
      );
    const stop = backend.listenReactions((counts) => {
      for (const [emoji, count] of Object.entries(counts) as [ReactionEmoji, number][]) {
        for (let i = 0; i < count; i++) {
          const timer = setTimeout(() => {
            timers.delete(timer);
            launch(emoji);
          }, Math.random() * staggerMs);
          timers.add(timer);
        }
      }
    });
    return () => {
      stop();
      timers.forEach(clearTimeout);
    };
  }, [backend]);

  const land = useCallback(
    (id: number) => setFlying((current) => current.filter((item) => item.id !== id)),
    [],
  );

  return (
    <View pointerEvents="none" className="absolute inset-0 overflow-hidden">
      {flying.map((item) => (
        <FlyingEmoji key={item.id} item={item} onLanded={land} />
      ))}
    </View>
  );
}

// Memoized and keyed by id: a re-render never restarts or stops a flight already under way.
const FlyingEmoji = memo(function FlyingEmoji({
  item,
  onLanded,
}: {
  item: Flying;
  onLanded: (id: number) => void;
}) {
  const { width, height } = useWindowDimensions();
  const progress = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: item.durationMs,
      useNativeDriver: false,
    }).start(({ finished }) => {
      // Removed only at the end of its flight, not when interrupted.
      if (finished) onLanded(item.id);
    });
  }, [item, onLanded, progress]);
  return (
    <Animated.Text
      testID="flying-reaction"
      style={{
        position: 'absolute',
        bottom: 0,
        left: item.x * Math.max(width - 48, 0),
        fontSize: 48,
        opacity: progress.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
        transform: [
          { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, -height] }) },
        ],
      }}
    >
      {item.emoji}
    </Animated.Text>
  );
});
