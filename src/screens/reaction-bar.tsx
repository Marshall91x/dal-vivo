import { useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';

import { copy } from '../copy';
import { reactionEmojis, type ReactionEmoji } from '../reactions';

// The phone's five fixed emoji (DV-08).
export function ReactionBar({ onTap }: { onTap: (emoji: ReactionEmoji) => void }) {
  return (
    <View
      accessibilityRole="toolbar"
      accessibilityLabel={copy.reactions.bar}
      className="flex-row justify-around border-t border-border bg-surface px-2 py-3"
    >
      {reactionEmojis.map((emoji) => (
        <ReactionButton key={emoji} emoji={emoji} onTap={onTap} />
      ))}
    </View>
  );
}

function ReactionButton({
  emoji,
  onTap,
}: {
  emoji: ReactionEmoji;
  onTap: (emoji: ReactionEmoji) => void;
}) {
  const [scale] = useState(() => new Animated.Value(1));
  const press = () => {
    // Pulses at once on every tap, even when the message leaves later.
    scale.setValue(1.4);
    Animated.spring(scale, {
      toValue: 1,
      friction: 4,
      useNativeDriver: false,
    }).start();
    onTap(emoji);
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={copy.reactions.labels[emoji]}
      onPress={press}
      className="min-h-14 min-w-14 items-center justify-center rounded-full"
    >
      <Animated.View style={{ transform: [{ scale }] }}>
        <Text className="text-4xl">{emoji}</Text>
      </Animated.View>
    </Pressable>
  );
}
