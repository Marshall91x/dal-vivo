import { useEffect, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';

import { copy } from '../copy';
import { createTapBatcher, reactionEmojis, type ReactionEmoji } from '../reactions';
import type { TalkBackend } from '../talk-backend';

// The user's call for the demo: at most one message per second from each phone. Taps are grouped,
// never dropped; there is no server-side limit.
export const reactionIntervalMs = 1000;

export function ReactionBar({ backend }: { backend: TalkBackend }) {
  const [batcher] = useState(() =>
    createTapBatcher((counts) => {
      // A lost reaction is cosmetic: nothing to recover.
      backend.sendReactions(counts).catch(() => undefined);
    }, reactionIntervalMs),
  );
  useEffect(() => () => batcher.dispose(), [batcher]);
  return (
    <View
      accessibilityLabel={copy.reactions.bar}
      className="flex-row justify-center gap-2 border-t border-border bg-surface p-3"
    >
      {reactionEmojis.map((emoji) => (
        <ReactionButton key={emoji} emoji={emoji} onTap={() => batcher.tap(emoji)} />
      ))}
    </View>
  );
}

function ReactionButton({ emoji, onTap }: { emoji: ReactionEmoji; onTap: () => void }) {
  const scale = useState(() => new Animated.Value(1))[0];
  const press = () => {
    onTap();
    // Immediate feedback, even though the message leaves later.
    scale.setValue(1.4);
    Animated.spring(scale, { toValue: 1, useNativeDriver: false }).start();
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={copy.reactions.send(emoji)}
      onPress={press}
      className="h-14 w-14 items-center justify-center rounded-full"
    >
      <Animated.Text style={{ fontSize: 32, transform: [{ scale }] }}>
        <Text>{emoji}</Text>
      </Animated.Text>
    </Pressable>
  );
}
