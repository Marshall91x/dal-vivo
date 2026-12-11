import { useRef } from 'react';
import { Pressable, Text, View } from 'react-native';

import { copy } from '../copy';
import { reactionIntervalMs, reactions } from '../reactions';
import type { TalkBackend } from '../talk-backend';

// The phone's emoji bar (DV-08): at most one reaction per second, extra taps are dropped.
export function ReactionBar({ backend }: { backend: TalkBackend }) {
  const last = useRef(-Infinity);
  return (
    <View className="flex-row justify-center gap-2 bg-background p-3">
      {reactions.map((emoji) => (
        <Pressable
          key={emoji}
          accessibilityRole="button"
          accessibilityLabel={copy.reactions.send(emoji)}
          className="min-h-14 min-w-14 items-center justify-center rounded-full bg-surface"
          onPress={() => {
            const now = Date.now();
            if (now - last.current < reactionIntervalMs) return;
            last.current = now;
            backend.sendReaction(emoji);
          }}
        >
          <Text className="text-3xl">{emoji}</Text>
        </Pressable>
      ))}
    </View>
  );
}
