import { useRef } from 'react';
import { Pressable, Text, View } from 'react-native';

import { copy } from '../copy';
import { reactionIntervalMs, reactions } from '../reactions';
import type { TalkBackend } from '../talk-backend';

// The phone's five reactions; at most one per second leaves the device (DV-08).
export function ReactionBar({ backend }: { backend: TalkBackend }) {
  const last = useRef(-Infinity);
  return (
    <View
      accessibilityLabel={copy.reactionBar}
      className="flex-row justify-center gap-2 border-t border-border bg-surface p-2"
    >
      {reactions.map((emoji) => (
        <Pressable
          key={emoji}
          accessibilityRole="button"
          accessibilityLabel={copy.reactions[emoji]}
          className="min-h-12 min-w-12 items-center justify-center rounded-xl"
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
