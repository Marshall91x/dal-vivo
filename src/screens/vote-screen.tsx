import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';

import type { Ballot, ReportRow } from '../ballots';
import { copy } from '../copy';
import type { TalkBackend } from '../talk-backend';
import { useVote } from '../use-vote';

// Cards stay readable on a desktop browser instead of stretching across it.
const maxCardWidth = 420;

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
  const { width } = useWindowDimensions();
  const hasCards = ballot.options.some((o) => o.card);
  const cardWidth = Math.min(width * 0.85, maxCardWidth);

  const option = (id: string, label: string) => {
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
  };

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
        {hasCards ? (
          // Cards side by side, the next one peeking out, swiped sideways (SPEC S10).
          <ScrollView horizontal contentContainerClassName="gap-4">
            {ballot.options.map(({ id, label, card }) => (
              <View
                key={id}
                style={{ width: cardWidth }}
                className={`gap-3 rounded-2xl border-2 bg-surface p-5 ${saved === id ? 'border-accent' : 'border-border'}`}
              >
                {card?.map((row) => <CardRow key={row.label} row={row} />)}
                {option(id, label)}
              </View>
            ))}
          </ScrollView>
        ) : (
          ballot.options.map(({ id, label }) => option(id, label))
        )}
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

// One report card line. Spoken as words: screen readers would read ✓ and ✗ as symbol names.
function CardRow({ row: { label, value } }: { row: ReportRow }) {
  const { yes, no } = copy.candidates;
  const mark = typeof value === 'number' ? String(value) : value ? yes.mark : no.mark;
  const spoken = typeof value === 'number' ? String(value) : value ? yes.spoken : no.spoken;
  return (
    <View
      accessible
      accessibilityLabel={copy.candidates.rowSpoken(label, spoken)}
      className="flex-row items-center justify-between gap-3"
    >
      <Text className="flex-1 text-lg text-text">{label}</Text>
      <Text className="text-2xl font-bold text-accent-alt">{mark}</Text>
    </View>
  );
}
