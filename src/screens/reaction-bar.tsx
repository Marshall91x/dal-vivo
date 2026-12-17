import { useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { copy } from "../copy";
import {
  createReactionBatcher,
  reactionEmojis,
  type ReactionEmoji,
} from "../reactions";
import type { TalkBackend } from "../talk-backend";

// The phone's 5 fixed emojis (DV-08): a tap is acknowledged at once, the message leaves batched.
export function ReactionBar({ backend }: { backend: TalkBackend }) {
  const batcher = useRef<ReturnType<typeof createReactionBatcher> | null>(null);
  const [pulse, setPulse] = useState<Partial<Record<ReactionEmoji, number>>>(
    {},
  );
  useEffect(() => {
    // A lost message only loses reactions: nothing to recover.
    const created = createReactionBatcher(
      (counts) => void backend.sendReactions(counts).catch(() => undefined),
    );
    batcher.current = created;
    return () => created.dispose();
  }, [backend]);

  return (
    <View
      accessibilityLabel={copy.reactions.bar}
      className="flex-row justify-center gap-2 p-3"
    >
      {reactionEmojis.map((emoji) => (
        <Pressable
          key={emoji}
          accessibilityRole="button"
          accessibilityLabel={copy.reactions.send(emoji)}
          onPress={() => {
            batcher.current?.tap(emoji);
            setPulse((p) => ({ ...p, [emoji]: (p[emoji] ?? 0) + 1 }));
          }}
          className="h-14 w-14 items-center justify-center rounded-full bg-surface active:bg-border"
        >
          {/* Keyed by tap count: every tap remounts the emoji, which pops in bigger. */}
          <Pop key={pulse[emoji] ?? 0} emoji={emoji} />
        </Pressable>
      ))}
    </View>
  );
}

function Pop({ emoji }: { emoji: string }) {
  const [big, setBig] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setBig(false), 150);
    return () => clearTimeout(t);
  }, []);
  return <Text className={big ? "text-4xl" : "text-3xl"}>{emoji}</Text>;
}
