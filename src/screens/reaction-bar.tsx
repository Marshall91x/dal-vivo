import { useEffect, useMemo, useState } from "react";
import { Animated, Pressable, Text, View } from "react-native";

import { copy } from "../copy";
import {
  createReactionBatcher,
  reactionEmojis,
  type ReactionEmoji,
} from "../reactions";
import type { TalkBackend } from "../talk-backend";

// The phone's 5 emoji (DV-08): every tap pulses at once, the message leaves batched.
export function ReactionBar({ backend }: { backend: TalkBackend }) {
  // A lost reaction is cosmetic: no retry, no error on screen.
  const batcher = useMemo(
    () =>
      createReactionBatcher(
        (counts) => void backend.sendReactions(counts).catch(() => {}),
      ),
    [backend],
  );
  useEffect(() => () => batcher.dispose(), [batcher]);
  return (
    <View className="flex-row justify-center gap-2 bg-background p-3">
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
      className="h-14 w-14 items-center justify-center rounded-full bg-surface"
    >
      <Animated.Text style={{ fontSize: 28, transform: [{ scale }] }}>
        <Text>{emoji}</Text>
      </Animated.Text>
    </Pressable>
  );
}
