import { useEffect, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';

import { copy } from '../copy';
import { createReactionBatcher, reactionEmojis, type ReactionEmoji } from '../reactions';
import type { TalkBackend } from '../talk-backend';

// The phone's 5 fixed emojis (DV-08): every tap pulses at once, the message leaves later grouped.
export function ReactionBar({ backend }: { backend: TalkBackend }) {
  const [batcher] = useState(() =>
    // A lost message is only a lost reaction: nothing to tell the audience.
    createReactionBatcher((counts) => void backend.sendReaction(counts).catch(() => undefined)),
  );
  useEffect(() => () => batcher.dispose(), [batcher]);
  return (
    <View
      accessibilityLabel={copy.reactions.bar}
      className="flex-row justify-center gap-2 border-t border-border bg-background p-3"
    >
      {reactionEmojis.map((emoji) => (
        <ReactionButton key={emoji} emoji={emoji} onTap={() => batcher.tap(emoji)} />
      ))}
    </View>
  );
}

function ReactionButton({ emoji, onTap }: { emoji: ReactionEmoji; onTap: () => void }) {
  const [scale] = useState(() => new Animated.Value(1));
  const press = () => {
    onTap();
    scale.setValue(1.4);
    Animated.spring(scale, {
      toValue: 1,
      friction: 4,
      useNativeDriver: false,
    }).start();
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={copy.reactions.send(emoji)}
      onPress={press}
      className="min-h-14 min-w-14 items-center justify-center rounded-xl bg-surface"
    >
      <Animated.Text style={{ transform: [{ scale }] }}>
        <Text className="text-3xl">{emoji}</Text>
      </Animated.Text>
    </Pressable>
  );
}
