import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';

import { copy } from '../copy';
import { reactionLimiter, reactions, type Reaction } from '../reactions';
import type { TalkBackend } from '../talk-backend';

const flightMs = 3000;

// Phone: the five fixed emoji, at most one sent a second.
export function ReactionBar({ backend }: { backend: TalkBackend }) {
  const allow = useRef(reactionLimiter()).current;
  return (
    <View className="flex-row justify-center gap-2 bg-background p-3">
      {reactions.map((reaction) => (
        <Pressable
          key={reaction}
          accessibilityRole="button"
          accessibilityLabel={copy.reactions.send(reaction)}
          onPress={() => allow() && backend.sendReaction(reaction)}
          className="min-h-14 min-w-14 items-center justify-center rounded-full border border-border bg-surface"
        >
          <Text className="text-3xl">{reaction}</Text>
        </Pressable>
      ))}
    </View>
  );
}

type Flight = { id: number; reaction: Reaction; left: number; rise: Animated.Value };

// Big screen: each reaction rises from the bottom and fades; nothing is kept after the flight.
export function FlyingReactions({ backend }: { backend: TalkBackend }) {
  const [flights, setFlights] = useState<Flight[]>([]);
  const nextId = useRef(0);

  useEffect(
    () =>
      backend.onReaction((reaction) => {
        const flight = {
          id: nextId.current++,
          reaction,
          left: 5 + Math.random() * 85,
          rise: new Animated.Value(0),
        };
        setFlights((current) => [...current, flight]);
        Animated.timing(flight.rise, {
          toValue: 1,
          duration: flightMs,
          useNativeDriver: false,
        }).start();
        setTimeout(() => setFlights((current) => current.filter((f) => f !== flight)), flightMs);
      }),
    [backend],
  );

  return (
    // Over the screen but not in the way: pointer events pass through to the commands.
    <View pointerEvents="none" className="absolute inset-0 overflow-hidden" aria-hidden>
      {flights.map(({ id, reaction, left, rise }) => (
        <Animated.Text
          key={id}
          style={{
            position: 'absolute',
            bottom: 0,
            left: `${left}%`,
            fontSize: 48,
            opacity: rise.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [0, -600] }) },
            ],
          }}
        >
          {reaction}
        </Animated.Text>
      ))}
    </View>
  );
}
