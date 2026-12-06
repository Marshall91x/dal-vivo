import { ScrollView, Text } from 'react-native';

import { copy } from '../copy';

// The fixed sentence (SPEC S12), shared by phones and the presenter's big screen.
export function RevealSentence() {
  return (
    <Text
      accessibilityRole="header"
      className="text-center text-4xl font-extrabold text-text md:text-6xl"
    >
      {copy.reveal}
    </Text>
  );
}

export function RevealScreen() {
  return (
    // ScrollView: with enlarged text the sentence may exceed short phone screens (AGENTS.md §6).
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName="grow items-center justify-center p-6"
    >
      <RevealSentence />
    </ScrollView>
  );
}
