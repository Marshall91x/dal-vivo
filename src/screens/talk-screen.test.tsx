import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { copy } from '../copy';
import { fakeTalkBackend } from '../testing/fake-talk-backend';
import { revealSentence } from '../testing/reveal-sentence';
import { TalkScreen } from './talk-screen';

describe('TalkScreen', () => {
  it('shows only a connecting indicator until the phase is known', async () => {
    const { backend } = fakeTalkBackend();
    backend.fetchPhaseRow.mockReturnValue(new Promise(() => undefined));

    await render(<TalkScreen backend={backend} deviceId="device-1" />);

    expect(screen.getByLabelText(copy.connecting)).toBeOnTheScreen();
    expect(screen.queryByText(copy.waiting.title)).toBeNull();
  });

  it('shows the waiting screen when the talk is in the waiting phase', async () => {
    const { backend } = fakeTalkBackend([{ phase: 'waiting', revision: 0, closed: false }]);

    await render(<TalkScreen backend={backend} deviceId="device-1" />);
    await act(async () => {});

    expect(screen.getByRole('header', { name: copy.waiting.title })).toBeOnTheScreen();
  });

  it('shows the reveal screen when the presenter opens it', async () => {
    const { backend, live } = fakeTalkBackend([{ phase: 'waiting', revision: 0, closed: false }]);
    await render(<TalkScreen backend={backend} deviceId="device-1" />);

    await act(async () => live().onPhaseRow({ phase: 'reveal', revision: 1, closed: false }));

    expect(screen.getByRole('header', { name: revealSentence })).toBeOnTheScreen();
  });

  it.each(['waiting', 'survey', 'candidates', 'reveal'])(
    'never shows the talk logo on the phones, in the %s phase either',
    async (phase) => {
      const { backend } = fakeTalkBackend([{ phase, revision: 0, closed: false }]);

      await render(<TalkScreen backend={backend} deviceId="device-1" />);
      await act(async () => {});

      expect(screen.queryByRole('image', { name: copy.presenter.logo })).toBeNull();
    },
  );

  it('goes back to the waiting screen after a reset', async () => {
    const { backend, live } = fakeTalkBackend([{ phase: 'reveal', revision: 3, closed: false }]);
    await render(<TalkScreen backend={backend} deviceId="device-1" />);
    await act(async () => {});

    await act(async () => live().onPhaseRow({ phase: 'waiting', revision: 4, closed: false }));

    expect(screen.getByRole('header', { name: copy.waiting.title })).toBeOnTheScreen();
  });

  it('shows the survey vote, and tells it when the presenter closes the phase', async () => {
    const { backend, live } = fakeTalkBackend([{ phase: 'survey', revision: 1, closed: false }]);
    await render(<TalkScreen backend={backend} deviceId="device-1" />);
    await act(async () => {});
    expect(screen.getByRole('header', { name: copy.survey.question })).toBeOnTheScreen();

    await act(async () => fireEvent.press(screen.getByRole('radio', { name: 'Mai' })));
    await act(async () => live().onPhaseRow({ phase: 'survey', revision: 2, closed: true }));

    expect(backend.castVote).toHaveBeenCalledWith('device-1', 'survey', 'never');
    expect(screen.getByText(copy.vote.closed)).toBeOnTheScreen();
  });

  it('moves from the survey to the candidates vote with no choice carried over', async () => {
    const { backend, live } = fakeTalkBackend([{ phase: 'survey', revision: 1, closed: false }]);
    await render(<TalkScreen backend={backend} deviceId="device-1" />);
    await act(async () => {});
    await act(async () => fireEvent.press(screen.getByRole('radio', { name: 'Mai' })));

    await act(async () => live().onPhaseRow({ phase: 'candidates', revision: 2, closed: false }));

    expect(screen.getByRole('header', { name: copy.candidates.question })).toBeOnTheScreen();
    expect(backend.fetchMyVote).toHaveBeenLastCalledWith('device-1', 'candidates');
    expect(screen.getByRole('radio', { name: 'Candidato 1' })).not.toBeChecked();
    expect(screen.queryByText(copy.vote.saved)).toBeNull();
    await act(async () => fireEvent.press(screen.getByRole('radio', { name: 'Candidato 1' })));
    expect(backend.castVote).toHaveBeenLastCalledWith('device-1', 'candidates', 'candidate_1');
  });

  describe('reaction bar', () => {
    const reaction = (emoji: keyof typeof copy.reactions.labels) =>
      screen.getByRole('button', { name: copy.reactions.labels[emoji] });

    it('is hidden while waiting', async () => {
      const { backend } = fakeTalkBackend([{ phase: 'waiting', revision: 0, closed: false }]);
      await render(<TalkScreen backend={backend} deviceId="device-1" />);
      await act(async () => {});

      expect(screen.queryByRole('button', { name: copy.reactions.labels['🔥'] })).toBeNull();
    });

    it.each(['survey', 'candidates', 'reveal'])(
      'shows the five emoji in the %s phase',
      async (phase) => {
        const { backend } = fakeTalkBackend([{ phase, revision: 1, closed: false }]);
        await render(<TalkScreen backend={backend} deviceId="device-1" />);
        await act(async () => {});

        for (const emoji of ['👏', '🔥', '🤯', '😂', '❤️'] as const) {
          expect(reaction(emoji)).toBeOnTheScreen();
        }
      },
    );

    it('sends the taps grouped, never more than one message every 500 ms', async () => {
      jest.useFakeTimers();
      const { backend } = fakeTalkBackend([{ phase: 'reveal', revision: 1, closed: false }]);
      await render(<TalkScreen backend={backend} deviceId="device-1" />);
      await act(async () => {});

      fireEvent.press(reaction('🔥'));
      fireEvent.press(reaction('🔥'));
      fireEvent.press(reaction('🔥'));
      fireEvent.press(reaction('❤️'));
      expect(backend.sendReactions.mock.calls).toEqual([[{ '🔥': 1 }]]);

      await act(async () => jest.advanceTimersByTime(500));
      expect(backend.sendReactions).toHaveBeenLastCalledWith({
        '🔥': 2,
        '❤️': 1,
      });
      jest.useRealTimers();
    });
  });
});
