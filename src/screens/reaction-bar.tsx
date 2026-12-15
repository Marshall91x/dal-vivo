import { useEffect, useState } from "react";
import { Animated, Pressable, Text, View } from "react-native";

import { copy } from "../copy";
import {
  createTapBatcher,
  reactionEmojis,
  type ReactionEmoji,
} from "../reactions";
import type { TalkBackend } from "../talk-backend";

// The phone's five reactions (DV-08): every tap pulses at once, the message leaves batched.
export function ReactionBar({ backend }: { backend: TalkBackend }) {
  const [batcher] = useState(() =>
    // A lost message is only a missed animation: nothing to recover.
    createTapBatcher(
      (batch) => void backend.sendReactions(batch).catch(() => undefined),
    ),
  );
  useEffect(() => () => batcher.stop(), [batcher]);
  return (
    <View
      accessibilityRole="toolbar"
      accessibilityLabel={copy.reactions.bar}
      className="flex-row justify-center gap-2 bg-background p-3"
    >
      {reactionEmojis.map((emoji) => (
        <ReactionButton
          key={emoji}
          emoji={emoji}
          onTap={() => batcher.tap(emoji)}
        />
      ))}
    </View>
  );
}

function ReactionButton({
  emoji,
  onTap,
}: {
  emoji: ReactionEmoji;
  onTap: () => void;
}) {
  const [scale] = useState(() => new Animated.Value(1));
  const press = () => {
    onTap();
    scale.setValue(1.4);
    Animated.spring(scale, { toValue: 1, useNativeDriver: false }).start();
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={copy.reactions.send(emoji)}
      onPress={press}
      className="min-h-14 min-w-14 items-center justify-center rounded-xl border border-border bg-surface"
    >
      <Animated.Text style={{ fontSize: 28, transform: [{ scale }] }}>
        <Text>{emoji}</Text>
      </Animated.Text>
    </Pressable>
  );
}
