import { ScrollView, Text, View } from "react-native";

import { copy } from "../copy";

export function WaitingScreen() {
  return (
    // ScrollView: with enlarged text the content may exceed short phone screens (AGENTS.md §6).
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName="grow items-center justify-center gap-6 p-6"
    >
      <View className="flex-row items-center gap-2 rounded-full border border-accent px-4 py-2">
        <View className="h-2.5 w-2.5 rounded-full bg-accent-alt" aria-hidden />
        <Text className="text-base font-bold uppercase tracking-widest text-accent-alt">
          {copy.appName}
        </Text>
      </View>
      <Text
        accessibilityRole="header"
        className="text-center text-4xl font-extrabold text-text"
      >
        {copy.waiting.title}
      </Text>
      <Text className="text-center text-lg text-muted">
        {copy.waiting.privacy}
      </Text>
    </ScrollView>
  );
}
