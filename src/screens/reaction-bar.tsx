import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { copy } from '../copy';
import { reactionThrottle, reactions, type Reaction } from '../reactions';

type Props = {
  onSend: (reaction: Reaction) => void;
};

// The five live reactions (DV-08); taps beyond one per second are dropped silently.
export function ReactionBar({ onSend }: Props) {
  const [tryTake] = useState(reactionThrottle);
  return (
    <View className="flex-row flex-wrap justify-center gap-2 border-t border-border bg-surface p-2">
      {reactions.map((reaction) => (
        <Pressable
          key={reaction}
          accessibilityRole="button"
          accessibilityLabel={copy.reactions.send(reaction)}
          onPress={() => tryTake() && onSend(reaction)}
          className="min-h-12 min-w-12 items-center justify-center rounded-full"
        >
          <Text className="text-3xl">{reaction}</Text>
        </Pressable>
      ))}
    </View>
  );
}
