import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { copy } from '../copy';
import { fakeTalkBackend } from '../testing/fake-talk-backend';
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

  it.each([
    ['candidates', copy.phaseTitles.candidates],
    ['reveal', copy.phaseTitles.reveal],
  ])('shows the %s screen when the presenter opens it', async (phase, title) => {
    const { backend, live } = fakeTalkBackend([{ phase: 'waiting', revision: 0, closed: false }]);
    await render(<TalkScreen backend={backend} deviceId="device-1" />);

    await act(async () => live().onPhaseRow({ phase, revision: 1, closed: false }));

    expect(screen.getByRole('header', { name: title })).toBeOnTheScreen();
  });

  it('goes back to the waiting screen after a reset', async () => {
    const { backend, live } = fakeTalkBackend([{ phase: 'reveal', revision: 3, closed: false }]);
    await render(<TalkScreen backend={backend} deviceId="device-1" />);
    await act(async () => {});

    await act(async () => live().onPhaseRow({ phase: 'waiting', revision: 4, closed: false }));

    expect(screen.getByRole('header', { name: copy.waiting.title })).toBeOnTheScreen();
  });

  describe('in the survey', () => {
    const options = Object.values(copy.survey.options);

    async function survey(closed = false) {
      const fake = fakeTalkBackend([{ phase: 'survey', revision: 1, closed }]);
      await render(<TalkScreen backend={fake.backend} deviceId="device-1" />);
      await act(async () => {});
      return fake;
    }
    const option = (name: string) => screen.getByRole('button', { name });
    const vote = async (name: string) => {
      await act(async () => fireEvent.press(option(name)));
      await act(async () => {});
    };

    it('asks the question with its four options as large buttons', async () => {
      await survey();

      expect(screen.getByRole('header', { name: copy.survey.question })).toBeOnTheScreen();
      expect(screen.getAllByRole('button')).toHaveLength(4);
      options.forEach((label) => expect(option(label)).toBeOnTheScreen());
    });

    it('sends the vote with the device id and says only that it is registered', async () => {
      const { backend } = await survey();

      await vote('Ogni giorno');

      expect(backend.castVote).toHaveBeenCalledWith('device-1', 'survey', 'daily');
      expect(screen.getByText(copy.vote.saved)).toBeOnTheScreen();
      expect(option('Ogni giorno')).toBeSelected();
      expect(option('Mai')).not.toBeSelected();
      expect(backend.fetchTally).not.toHaveBeenCalled();
      expect(screen.queryByText(/%/)).toBeNull();
    });

    it('lets the device change its vote while the phase is open', async () => {
      const { backend } = await survey();

      await vote('Mai');
      await vote('Non posso più farne a meno');

      expect(backend.castVote.mock.calls).toEqual([
        ['device-1', 'survey', 'never'],
        ['device-1', 'survey', 'cant_live_without'],
      ]);
      expect(option('Non posso più farne a meno')).toBeSelected();
      expect(option('Mai')).not.toBeSelected();
    });

    it('takes one vote at a time, so the last choice is the one the server keeps', async () => {
      const { backend } = await survey();
      backend.castVote.mockReturnValueOnce(new Promise(() => undefined));

      await vote('Mai');

      options.forEach((label) => expect(option(label)).toBeDisabled());
      expect(screen.queryByText(copy.vote.saved)).toBeNull();
    });

    it('says when the vote did not go through, and accepts it again', async () => {
      const { backend } = await survey();
      backend.castVote.mockRejectedValueOnce(new Error('offline'));

      await vote('Mai');
      expect(screen.getByText(copy.vote.failed)).toBeOnTheScreen();
      expect(screen.queryByText(copy.vote.saved)).toBeNull();

      await vote('Mai');
      expect(screen.getByText(copy.vote.saved)).toBeOnTheScreen();
    });

    it('takes no more votes once the presenter closes the phase', async () => {
      const { live } = await survey();
      await vote('Qualche volta');

      await act(async () => live().onPhaseRow({ phase: 'survey', revision: 2, closed: true }));

      expect(screen.getByText(copy.vote.closed)).toBeOnTheScreen();
      expect(screen.getByText(copy.vote.saved)).toBeOnTheScreen();
      options.forEach((label) => expect(option(label)).toBeDisabled());
    });

    it('opens already closed after a late join, without results', async () => {
      await survey(true);

      expect(screen.getByText(copy.vote.closed)).toBeOnTheScreen();
      options.forEach((label) => expect(option(label)).toBeDisabled());
      expect(screen.queryByText(/%/)).toBeNull();
    });
  });
});
