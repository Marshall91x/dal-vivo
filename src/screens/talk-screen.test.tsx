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
});
