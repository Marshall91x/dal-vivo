import { memo, useCallback, useEffect, useRef, useState } from "react";
import { Animated, Easing, useWindowDimensions, View } from "react-native";

import { flushMs, type ReactionCounts } from "../reactions";
import type { TalkBackend } from "../talk-backend";

export const maxFlying = 40;
type Flying = { id: number; emoji: string; left: number; duration: number };

// The big screen's flying emojis (DV-08). Separate and memoized: a reaction re-renders only this
// layer, never the results, QR and buttons. pointerEvents none keeps the presenter's buttons usable.
export const FlyingReactions = memo(function FlyingReactions({
  backend,
}: {
  backend: TalkBackend;
}) {
  const [flying, setFlying] = useState<Flying[]>([]);
  const nextId = useRef(0);
  // Stable, so a re-render never restarts an emoji's animation.
  const land = useCallback(
    (id: number) => setFlying((list) => list.filter((x) => x.id !== id)),
    [],
  );
  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const stop = backend.listenReactions((counts: ReactionCounts) => {
      const total = Object.values(counts).reduce((a, b) => a + b, 0);
      let i = 0;
      for (const [emoji, count] of Object.entries(counts)) {
        for (let n = 0; n < count; n++, i++) {
          // Staggered across the batch interval, so N taps read as N emojis, not one clump.
          const t = setTimeout(
            () => {
              timers.delete(t);
              setFlying((list) =>
                list.length >= maxFlying
                  ? list
                  : [
                      ...list,
                      {
                        id: nextId.current++,
                        emoji,
                        left: Math.random(),
                        duration: 2500 + Math.random() * 1000,
                      },
                    ],
              );
            },
            (i * flushMs) / total,
          );
          timers.add(t);
        }
      }
    });
    return () => {
      stop();
      timers.forEach(clearTimeout);
    };
  }, [backend]);

  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
    >
      {flying.map((f) => (
        <FlyingEmoji key={f.id} item={f} onDone={land} />
      ))}
    </View>
  );
});

function FlyingEmoji({
  item,
  onDone,
}: {
  item: Flying;
  onDone: (id: number) => void;
}) {
  const { width, height } = useWindowDimensions();
  const [progress] = useState(() => new Animated.Value(0));
  // Started once per emoji: re-renders never restart it; removed only when it really finishes.
  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: item.duration,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished) onDone(item.id);
    });
  }, [progress, item, onDone]);
  return (
    <Animated.Text
      testID="flying-reaction"
      style={{
        position: "absolute",
        bottom: 0,
        left: item.left * Math.max(0, width - 48),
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
      {item.emoji}
    </Animated.Text>
  );
}
