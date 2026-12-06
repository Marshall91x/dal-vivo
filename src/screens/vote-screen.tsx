import { Pressable, ScrollView, Text, View } from 'react-native';

import type { Ballot } from '../ballots';
import { copy } from '../copy';
import type { TalkBackend } from '../talk-backend';
import { useVote } from '../use-vote';

type Props = {
  backend: TalkBackend;
  deviceId: string;
  ballot: Ballot;
  // A closed phase keeps its screen but takes no more votes (SPEC S3).
  closed: boolean;
};

// One question per screen, large options; the phone never shows results (SPEC S6, S9).
export function VoteScreen({ backend, deviceId, ballot, closed }: Props) {
  const { saved, status, vote } = useVote(backend, deviceId, ballot.id);
  const messages = [
    status === 'saved' && copy.vote.saved,
    status === 'failed' && copy.vote.failed,
    closed && copy.vote.closed,
  ].filter((m) => m !== false);

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName="grow justify-center gap-4 p-6"
    >
      <Text accessibilityRole="header" className="mb-2 text-center text-3xl font-extrabold text-text">
        {ballot.question}
      </Text>
      {/* A radio group: web screen readers announce «checked», they ignore «selected» on buttons. */}
      <View accessibilityRole="radiogroup" accessibilityLabel={ballot.question} className="gap-4">
      {ballot.options.map(({ id, label }) => {
        const selected = saved === id;
        const disabled = closed || status === 'sending';
        return (
          <Pressable
            key={id}
            accessibilityRole="radio"
            aria-checked={selected}
            disabled={disabled}
            onPress={() => vote(id)}
            className={`min-h-16 justify-center rounded-2xl border-2 px-5 py-4 ${selected ? 'border-accent bg-accent' : 'border-border bg-surface'} ${disabled ? 'opacity-60' : ''}`}
          >
            <Text className="text-center text-2xl font-bold text-text">{label}</Text>
          </Pressable>
        );
      })}
      </View>
      {/* Always mounted: screen readers skip a live region inserted together with its text. */}
      <View testID="vote-status" accessibilityLiveRegion="polite" className="gap-1">
        {messages.map((m) => (
          <Text key={m} className="text-center text-xl font-bold text-accent-alt">
            {m}
          </Text>
        ))}
      </View>
    </ScrollView>
  );
}
