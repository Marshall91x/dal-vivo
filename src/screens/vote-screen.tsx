import {
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

import type { Ballot, ReportRow } from "../ballots";
import { copy } from "../copy";
import type { TalkBackend } from "../talk-backend";
import { useVote } from "../use-vote";
import { useCompact } from "./use-compact";

// Share of the screen a card takes. The cards sit inside the screen's padding, so at 0.85 the
// second one was hidden; at 0.7 it peeks out about 50 px on a 390 px phone and invites the swipe.
const cardShare = 0.7;
// Cards stay readable on a desktop browser instead of stretching across it.
const maxCardWidth = 420;
// Below this a side-by-side card is too narrow to read (200% zoom on a phone): stack them instead.
const minCardWidth = 220;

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
    status === "saved" && copy.vote.saved,
    status === "failed" && copy.vote.failed,
    closed && copy.vote.closed,
  ].filter((m) => m !== false);
  const { width } = useWindowDimensions();
  const hasCards = ballot.options.every((o) => o.card);
  const cardWidth = Math.min(width * cardShare, maxCardWidth);
  const sideBySide = cardWidth >= minCardWidth;
  const compact = useCompact();

  const card = (
    { id, label, card: rows }: Ballot["options"][number],
    style?: { width: number },
  ) => (
    <View
      key={id}
      style={style}
      className={`gap-3 rounded-2xl border-2 bg-surface ${compact ? "p-2" : "p-5"} ${saved === id ? "border-accent-alt" : "border-border"}`}
    >
      {rows?.map((row) => (
        <CardRow key={row.label} row={row} compact={compact} />
      ))}
      {option(id, label)}
    </View>
  );

  const option = (id: string, label: string) => {
    const selected = saved === id;
    const disabled = closed || status === "sending";
    return (
      <Pressable
        key={id}
        accessibilityRole="radio"
        aria-checked={selected}
        disabled={disabled}
        onPress={() => vote(id)}
        className={`min-h-16 justify-center rounded-2xl border-2 py-4 ${compact ? "px-2" : "px-5"} ${selected ? "border-accent bg-accent" : "border-border bg-surface"} ${disabled ? "opacity-60" : ""}`}
      >
        <Text
          className={`text-center font-bold text-text ${compact ? "text-xl" : "text-2xl"}`}
        >
          {label}
        </Text>
      </Pressable>
    );
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName={`grow justify-center gap-4 ${compact ? "p-2" : "p-6"}`}
    >
      <Text
        accessibilityRole="header"
        className={`mb-2 text-center font-extrabold text-text ${compact ? "text-xl" : "text-3xl"}`}
      >
        {ballot.question}
      </Text>
      {/* A radio group: web screen readers announce «checked», they ignore «selected» on buttons. */}
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={ballot.question}
        className="gap-4"
      >
        {hasCards ? (
          sideBySide ? (
            // Side by side, swiped one at a time (SPEC S10). On the web, paging is CSS scroll
            // snapping on each card.
            <ScrollView
              testID="swipe-cards"
              horizontal
              pagingEnabled
              contentContainerClassName="gap-4"
            >
              {ballot.options.map((o) => card(o, { width: cardWidth }))}
            </ScrollView>
          ) : (
            ballot.options.map((o) => card(o))
          )
        ) : (
          ballot.options.map(({ id, label }) => option(id, label))
        )}
      </View>
      {/* Always mounted: screen readers skip a live region inserted together with its text. */}
      <View
        testID="vote-status"
        accessibilityLiveRegion="polite"
        className="gap-1"
      >
        {messages.map((m) => (
          <Text
            key={m}
            className="text-center text-xl font-bold text-accent-alt"
          >
            {m}
          </Text>
        ))}
      </View>
    </ScrollView>
  );
}

// One report card line, spoken as words.
function CardRow({
  row: { label, value },
  compact,
}: {
  row: ReportRow;
  compact: boolean;
}) {
  const { yes, no } = copy.reportCard;
  const shown =
    typeof value === "number"
      ? { mark: String(value), spoken: String(value) }
      : value
        ? yes
        : no;
  return (
    <View
      accessible
      accessibilityLabel={copy.reportCard.rowSpoken(label, shown.spoken)}
      className="flex-row items-center justify-between gap-3"
    >
      {/* At 200% a long word may break, so the mark never leaves the card. */}
      <Text
        className={`min-w-0 flex-1 break-words text-text ${compact ? "text-sm" : "text-lg"}`}
      >
        {label}
      </Text>
      <Text className="shrink-0 text-2xl font-bold text-accent-alt">
        {shown.mark}
      </Text>
    </View>
  );
}
