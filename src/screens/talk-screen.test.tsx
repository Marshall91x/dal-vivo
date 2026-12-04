import { act, render, screen } from '@testing-library/react-native';

import { copy } from '../copy';
import { fakeTalkBackend } from '../testing/fake-talk-backend';
import { TalkScreen } from './talk-screen';

describe('TalkScreen', () => {
  it('waits until the phase is known', async () => {
    const { backend } = fakeTalkBackend();
    backend.fetchPhaseRow.mockReturnValue(new Promise(() => undefined));

    await render(<TalkScreen backend={backend} deviceId="device-1" />);

    expect(screen.getByRole('header', { name: copy.waiting.title })).toBeOnTheScreen();
  });

  it.each([
    ['survey', copy.phaseTitles.survey],
    ['candidates', copy.phaseTitles.candidates],
    ['reveal', copy.phaseTitles.reveal],
  ])('shows the %s screen when the presenter opens it', async (phase, title) => {
    const { backend, live } = fakeTalkBackend([{ phase: 'waiting', revision: 0 }]);
    await render(<TalkScreen backend={backend} deviceId="device-1" />);

    await act(async () => live().onPhaseRow({ phase, revision: 1 }));

    expect(screen.getByRole('header', { name: title })).toBeOnTheScreen();
  });

  it('goes back to the waiting screen after a reset', async () => {
    const { backend, live } = fakeTalkBackend([{ phase: 'reveal', revision: 3 }]);
    await render(<TalkScreen backend={backend} deviceId="device-1" />);
    await act(async () => {});

    await act(async () => live().onPhaseRow({ phase: 'waiting', revision: 4 }));

    expect(screen.getByRole('header', { name: copy.waiting.title })).toBeOnTheScreen();
  });
});
