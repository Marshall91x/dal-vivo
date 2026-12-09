import { ScrollView, Text } from "react-native";

import { copy } from "../copy";
import { useCompact } from "./use-compact";

// The fixed sentence (SPEC S12), shared by phones and the presenter's big screen.
export function RevealSentence() {
  const compact = useCompact();
  return (
    <Text
      accessibilityRole="header"
      className={`text-center font-extrabold text-text md:text-6xl ${compact ? "text-2xl" : "text-4xl"}`}
    >
      {copy.reveal}
    </Text>
  );
}

export function RevealScreen() {
  const compact = useCompact();
  return (
    // ScrollView: with enlarged text the sentence may exceed short phone screens (AGENTS.md §6).
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName={`grow items-center justify-center ${compact ? "p-2" : "p-6"}`}
    >
      <RevealSentence />
    </ScrollView>
  );
}
