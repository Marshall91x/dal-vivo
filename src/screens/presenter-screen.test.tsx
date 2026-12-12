import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Dimensions } from 'react-native';
import { renderSVG } from 'uqr';

import { copy } from '../copy';
import { fakeTalkBackend } from '../testing/fake-talk-backend';
import { revealSentence } from '../testing/reveal-sentence';
import brand from '../theme/brand.json';
import { PresenterScreen } from './presenter-screen';

jest.mock('uqr', () => ({ renderSVG: jest.fn(jest.requireActual('uqr').renderSVG) }));

const publicUrl = 'https://dalvivo.vercel.app';
const onInvalidCode = jest.fn();

beforeEach(() => onInvalidCode.mockClear());

async function presenter(row: unknown) {
  const fake = fakeTalkBackend([row]);
  await render(
    <PresenterScreen
      backend={fake.backend}
      code="code-1"
      publicUrl={publicUrl}
      onInvalidCode={onInvalidCode}
    />,
  );
  await act(async () => {});
  return fake;
}

const button = (name: string) => screen.getByRole('button', { name });
// Presses and lets the command, the re-read and the unlock finish, as between two real clicks.
const press = async (name: string) => {
  await act(async () => fireEvent.press(button(name)));
  await act(async () => {});
};

describe('PresenterScreen', () => {
  it('shows only a connecting indicator while the server checks the code', async () => {
    const { backend } = fakeTalkBackend();
    backend.checkPresenterCode.mockReturnValue(new Promise(() => undefined));

    await render(
      <PresenterScreen
        backend={backend}
        code="code-1"
        publicUrl={publicUrl}
        onInvalidCode={onInvalidCode}
      />,
    );

    expect(screen.getByLabelText(copy.connecting)).toBeOnTheScreen();
    expect(backend.checkPresenterCode).toHaveBeenCalledWith('code-1');
  });

  it('refuses a wrong code without showing the commands or joining the talk', async () => {
    const { backend } = fakeTalkBackend();
    backend.checkPresenterCode.mockResolvedValue(false);

    await render(
      <PresenterScreen
        backend={backend}
        code="wrong"
        publicUrl={publicUrl}
        onInvalidCode={onInvalidCode}
      />,
    );
    await act(async () => {});

    expect(screen.getByRole('header', { name: copy.presenter.invalidLink })).toBeOnTheScreen();
    expect(screen.queryByRole('button')).toBeNull();
    expect(backend.connect).not.toHaveBeenCalled();
    // So a reload, or the public link in the same tab, no longer reopens the refused view.
    expect(onInvalidCode).toHaveBeenCalledTimes(1);
  });

  it('keeps connecting when the check fails for the network, instead of calling the link invalid', async () => {
    const { backend } = fakeTalkBackend();
    backend.checkPresenterCode.mockRejectedValue(new Error('offline'));

    await render(
      <PresenterScreen
        backend={backend}
        code="code-1"
        publicUrl={publicUrl}
        onInvalidCode={onInvalidCode}
      />,
    );
    await act(async () => {});

    expect(screen.getByLabelText(copy.connecting)).toBeOnTheScreen();
    expect(screen.queryByText(copy.presenter.invalidLink)).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(backend.connect).not.toHaveBeenCalled();
    expect(onInvalidCode).not.toHaveBeenCalled();
  });

  it('checks the code again by itself until the network answers', async () => {
    jest.useFakeTimers();
    try {
      const { backend } = fakeTalkBackend([{ phase: 'waiting', revision: 0, closed: false }]);
      backend.checkPresenterCode.mockRejectedValueOnce(new Error('offline'));
      await render(
        <PresenterScreen
          backend={backend}
          code="code-1"
          publicUrl={publicUrl}
          onInvalidCode={onInvalidCode}
        />,
      );
      await act(async () => {});
      expect(backend.connect).not.toHaveBeenCalled();

      await act(async () => jest.advanceTimersByTime(3000));

      expect(backend.checkPresenterCode).toHaveBeenCalledTimes(2);
      expect(backend.connect).toHaveBeenCalledWith(null, expect.anything());
    } finally {
      jest.useRealTimers();
    }
  });

  it('ignores a check that answers after the screen is gone', async () => {
    jest.useFakeTimers();
    try {
      const { backend } = fakeTalkBackend();
      let answer: (valid: boolean) => void = () => undefined;
      backend.checkPresenterCode.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
      const { unmount } = await render(
        <PresenterScreen
          backend={backend}
          code="code-1"
          publicUrl={publicUrl}
          onInvalidCode={onInvalidCode}
        />,
      );

      await act(async () => unmount());
      await act(async () => answer(false));
      await act(async () => jest.advanceTimersByTime(10000));

      expect(onInvalidCode).not.toHaveBeenCalled();
      expect(backend.checkPresenterCode).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('shows only the connecting indicator while the phase is not known yet', async () => {
    const { backend } = fakeTalkBackend();
    backend.fetchPhaseRow.mockReturnValue(new Promise(() => undefined));
    await render(
      <PresenterScreen
        backend={backend}
        code="code-1"
        publicUrl={publicUrl}
        onInvalidCode={onInvalidCode}
      />,
    );
    await act(async () => {});

    expect(screen.getByLabelText(copy.connecting)).toBeOnTheScreen();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('follows the talk without counting itself among the connected devices', async () => {
    const { backend } = await presenter({ phase: 'waiting', revision: 0, closed: false });

    expect(backend.connect).toHaveBeenCalledWith(null, expect.anything());
  });

  it.each(['waiting', 'survey', 'candidates', 'reveal'])(
    'shows the talk logo in the %s phase, only on the big screen',
    async (phase) => {
      await presenter({ phase, revision: 0, closed: false });

      expect(screen.getByRole('image', { name: copy.presenter.logo })).toBeOnTheScreen();
    },
  );

  describe('in the waiting phase', () => {
    it('shows a huge QR towards the public URL, with the URL written below', async () => {
      await presenter({ phase: 'waiting', revision: 0, closed: false });

      const qr = screen.getByLabelText(copy.presenter.scanHint);
      expect(renderSVG).toHaveBeenCalledWith(publicUrl, {
        border: 4,
        whiteColor: brand.colors.text,
        blackColor: brand.colors.background,
      });
      // react-native-web encodes utf8 SVG data URIs itself: encoding them here breaks the image.
      expect(qr.props.source).toEqual({
        uri: `data:image/svg+xml;utf8,${jest.mocked(renderSVG).mock.results.at(-1)?.value}`,
      });
      expect(screen.getByText('dalvivo.vercel.app')).toBeOnTheScreen();
      expect(screen.getByText(copy.phaseTitles.waiting)).toBeOnTheScreen();
    });

    // The rest of the waiting column (logo, titles, URL, buttons) takes about 520 px of height.
    it.each([
      [1920, 1080, 540],
      [1440, 900, 360],
      [800, 1600, 440],
    ])(
      'makes the QR as big as fits on a %i×%i screen without scrolling: %i px',
      async (width, height, size) => {
        const dimensions = jest
          .spyOn(Dimensions, 'get')
          .mockReturnValue({ width, height, scale: 1, fontScale: 1 });
        try {
          await presenter({ phase: 'waiting', revision: 0, closed: false });

          expect(screen.getByLabelText(copy.presenter.scanHint)).toHaveStyle({
            width: size,
            height: size,
          });
        } finally {
          dimensions.mockRestore();
        }
      },
    );

    it('counts the connected people and promises anonymous data', async () => {
      const { live } = await presenter({ phase: 'waiting', revision: 0, closed: false });

      await act(async () => live().onConnectedDevicesChange(42));
      expect(screen.getByText(copy.presenter.connectedDevices(42))).toBeOnTheScreen();
      expect(screen.getByText(copy.waiting.privacy)).toBeOnTheScreen();

      await act(async () => live().onConnectedDevicesChange(1));
      expect(screen.getByText('1 persona collegata')).toBeOnTheScreen();
    });

    it('opens the survey, and has no phase before this one', async () => {
      const { backend } = await presenter({ phase: 'waiting', revision: 0, closed: false });

      expect(button(copy.presenter.previous)).toBeDisabled();
      expect(button(copy.presenter.close)).toBeDisabled();
      await press(copy.presenter.next);

      expect(backend.setPhase).toHaveBeenCalledWith('code-1', 'waiting', 'survey');
    });
  });

  describe('in a voting phase', () => {
    it('names the phase and moves back and forth', async () => {
      const { backend } = await presenter({ phase: 'survey', revision: 1, closed: false });

      expect(screen.getByRole('header', { name: copy.phaseTitles.survey })).toBeOnTheScreen();
      expect(screen.queryByLabelText(copy.presenter.scanHint)).toBeNull();
      // S11: the count belongs to the waiting screen, away from DV-04's vote count.
      expect(screen.queryByText(copy.presenter.connectedDevices(0))).toBeNull();
      await press(copy.presenter.previous);
      await press(copy.presenter.next);

      // Each command says which phase it starts from, so the server can refuse a stale one.
      expect(backend.setPhase.mock.calls).toEqual([
        ['code-1', 'survey', 'waiting'],
        ['code-1', 'survey', 'candidates'],
      ]);
    });

    it('closes the phase once, then says it is closed', async () => {
      const { backend, live } = await presenter({
        phase: 'candidates',
        revision: 2,
        closed: false,
      });

      await press(copy.presenter.close);
      expect(backend.closePhase).toHaveBeenCalledWith('code-1', 'candidates');

      await act(async () => live().onPhaseRow({ phase: 'candidates', revision: 3, closed: true }));
      expect(screen.getByText(copy.presenter.closed)).toBeOnTheScreen();
      expect(button(copy.presenter.close)).toBeDisabled();
    });
  });

  describe('vote count', () => {
    it('shows how many votes have arrived, never the split while the phase is open', async () => {
      const { backend } = fakeTalkBackend([{ phase: 'survey', revision: 1, closed: false }]);
      backend.fetchTally.mockResolvedValue({ daily: 2, sometimes: 1 });
      await render(
        <PresenterScreen
          backend={backend}
          code="code-1"
          publicUrl={publicUrl}
          onInvalidCode={onInvalidCode}
        />,
      );
      await act(async () => {});

      expect(backend.fetchTally).toHaveBeenCalledWith('code-1', 'survey');
      expect(screen.getByText(copy.survey.question)).toBeOnTheScreen();
      expect(screen.getByText(copy.presenter.votes(3))).toBeOnTheScreen();
      expect(screen.queryByText(/%/)).toBeNull();
    });

    it('updates the count live while votes arrive', async () => {
      jest.useFakeTimers();
      try {
        const { backend } = fakeTalkBackend([{ phase: 'survey', revision: 1, closed: false }]);
        backend.fetchTally.mockResolvedValueOnce({ daily: 1 }).mockResolvedValue({ daily: 1, never: 4 });
        await render(
          <PresenterScreen
            backend={backend}
            code="code-1"
            publicUrl={publicUrl}
            onInvalidCode={onInvalidCode}
          />,
        );
        await act(async () => {});
        expect(screen.getByText(copy.presenter.votes(1))).toBeOnTheScreen();

        await act(async () => jest.advanceTimersByTime(2000));

        expect(screen.getByText(copy.presenter.votes(5))).toBeOnTheScreen();
      } finally {
        jest.useRealTimers();
      }
    });

    it('keeps the last count when a read fails', async () => {
      jest.useFakeTimers();
      try {
        const { backend } = fakeTalkBackend([{ phase: 'survey', revision: 1, closed: false }]);
        backend.fetchTally
          .mockResolvedValueOnce({ daily: 2 })
          .mockRejectedValueOnce(new Error('offline'))
          .mockResolvedValue({ daily: 3 });
        await render(
          <PresenterScreen
            backend={backend}
            code="code-1"
            publicUrl={publicUrl}
            onInvalidCode={onInvalidCode}
          />,
        );
        await act(async () => {});

        await act(async () => jest.advanceTimersByTime(2000));
        expect(screen.getByText(copy.presenter.votes(2))).toBeOnTheScreen();

        await act(async () => jest.advanceTimersByTime(2000));
        expect(screen.getByText(copy.presenter.votes(3))).toBeOnTheScreen();
      } finally {
        jest.useRealTimers();
      }
    });

    it('shows the percentage of every option once the phase is closed', async () => {
      const { backend, live } = await presenter({ phase: 'survey', revision: 1, closed: false });
      backend.fetchTally.mockResolvedValue({ daily: 2, sometimes: 1 });

      await act(async () => live().onPhaseRow({ phase: 'survey', revision: 2, closed: true }));

      expect(screen.getByLabelText('Ogni giorno: 67%')).toBeOnTheScreen();
      expect(screen.getByLabelText('Qualche volta: 33%')).toBeOnTheScreen();
      expect(screen.getByLabelText('Mai: 0%')).toBeOnTheScreen();
      expect(screen.getByLabelText('Non posso più farne a meno: 0%')).toBeOnTheScreen();
      expect(screen.getByText(copy.presenter.votes(3))).toBeOnTheScreen();
    });

    it('counts the candidates vote live, and splits it between the candidates once closed', async () => {
      const { backend, live } = await presenter({ phase: 'candidates', revision: 1, closed: false });
      expect(backend.fetchTally).toHaveBeenCalledWith('code-1', 'candidates');
      backend.fetchTally.mockResolvedValue({ candidate_1: 1, candidate_2: 3 });

      await act(async () => live().onPhaseRow({ phase: 'candidates', revision: 2, closed: true }));

      expect(screen.getByText(copy.candidates.question)).toBeOnTheScreen();
      expect(screen.getByText(copy.presenter.votes(4))).toBeOnTheScreen();
      expect(screen.getByLabelText('Candidato 1: 25%')).toBeOnTheScreen();
      expect(screen.getByLabelText('Candidato 2: 75%')).toBeOnTheScreen();
    });

    it('sets the votes against the most devices connected during the phase', async () => {
      const { live } = await presenter({ phase: 'survey', revision: 1, closed: false });

      await act(async () => live().onConnectedDevicesChange(5));
      // A phone that voted and then locked its screen leaves the count, not the votes.
      await act(async () => live().onConnectedDevicesChange(3));
      expect(screen.getByText(copy.presenter.ofConnected(5))).toBeOnTheScreen();

      // A new phase starts from the devices connected now.
      await act(async () => live().onPhaseRow({ phase: 'candidates', revision: 2, closed: false }));
      expect(screen.getByText(copy.presenter.ofConnected(3))).toBeOnTheScreen();
    });

    it('shows zero percent everywhere when nobody voted', async () => {
      await presenter({ phase: 'survey', revision: 1, closed: true });

      expect(screen.getByLabelText('Mai: 0%')).toBeOnTheScreen();
      expect(screen.getByText(copy.presenter.votes(0))).toBeOnTheScreen();
    });

    it.each(['waiting', 'reveal'])('reads no tally in the %s phase', async (phase) => {
      const { backend } = await presenter({ phase, revision: 1, closed: false });

      expect(backend.fetchTally).not.toHaveBeenCalled();
      expect(screen.queryByText(copy.presenter.votes(0))).toBeNull();
    });

    it('stops reading the tally once the talk leaves the vote', async () => {
      jest.useFakeTimers();
      try {
        const { backend, live } = fakeTalkBackend([{ phase: 'survey', revision: 1, closed: false }]);
        await render(
          <PresenterScreen
            backend={backend}
            code="code-1"
            publicUrl={publicUrl}
            onInvalidCode={onInvalidCode}
          />,
        );
        await act(async () => {});
        await act(async () => live().onPhaseRow({ phase: 'waiting', revision: 2, closed: false }));
        backend.fetchTally.mockClear();

        await act(async () => jest.advanceTimersByTime(10000));

        expect(backend.fetchTally).not.toHaveBeenCalled();
      } finally {
        jest.useRealTimers();
      }
    });
  });

  it('shows the same reveal sentence as the phones', async () => {
    await presenter({ phase: 'reveal', revision: 4, closed: false });

    expect(screen.getByRole('header', { name: revealSentence })).toBeOnTheScreen();
  });

  it('has no phase after the reveal, which cannot be closed', async () => {
    await presenter({ phase: 'reveal', revision: 4, closed: false });

    expect(button(copy.presenter.next)).toBeDisabled();
    expect(button(copy.presenter.close)).toBeDisabled();
    expect(button(copy.presenter.previous)).toBeEnabled();
  });

  describe('reset', () => {
    it('asks for confirmation before resetting', async () => {
      const { backend } = await presenter({ phase: 'reveal', revision: 4, closed: false });

      await press(copy.presenter.reset);

      // An alert, so a screen reader announces the question that replaced the button.
      expect(screen.getByRole('alert')).toHaveTextContent(copy.presenter.resetQuestion);
      expect(backend.resetTalk).not.toHaveBeenCalled();
      await press(copy.presenter.resetConfirm);
      expect(backend.resetTalk).toHaveBeenCalledWith('code-1');
      expect(screen.queryByText(copy.presenter.resetQuestion)).toBeNull();
    });

    it('can be cancelled', async () => {
      const { backend } = await presenter({ phase: 'reveal', revision: 4, closed: false });

      await press(copy.presenter.reset);
      await press(copy.presenter.resetCancel);

      expect(backend.resetTalk).not.toHaveBeenCalled();
      expect(button(copy.presenter.reset)).toBeOnTheScreen();
    });
  });

  it('disables the commands while one is in flight', async () => {
    const { backend } = await presenter({ phase: 'survey', revision: 1, closed: false });
    let finish: () => void = () => undefined;
    backend.setPhase.mockReturnValueOnce(new Promise<void>((resolve) => (finish = resolve)));

    await press(copy.presenter.next);
    expect(button(copy.presenter.previous)).toBeDisabled();
    expect(button(copy.presenter.close)).toBeDisabled();
    expect(button(copy.presenter.reset)).toBeDisabled();

    await act(async () => finish());
    expect(button(copy.presenter.previous)).toBeEnabled();
  });

  it('shows the phase the server has before taking the next command', async () => {
    const { backend } = await presenter({ phase: 'survey', revision: 1, closed: false });
    let deliver: (row: unknown) => void = () => undefined;
    backend.fetchPhaseRow.mockReturnValueOnce(new Promise((resolve) => (deliver = resolve)));

    // The command succeeds, but neither realtime nor the re-read has brought the new phase yet.
    await press(copy.presenter.next);
    expect(button(copy.presenter.previous)).toBeDisabled();

    await act(async () => deliver({ phase: 'candidates', revision: 2, closed: false }));
    await press(copy.presenter.previous);

    expect(backend.setPhase.mock.calls).toEqual([
      ['code-1', 'survey', 'candidates'],
      ['code-1', 'candidates', 'survey'],
    ]);
  });

  it('unlocks when that read fails: the server refuses a command from a stale phase', async () => {
    const { backend } = await presenter({ phase: 'survey', revision: 1, closed: false });
    backend.fetchPhaseRow.mockRejectedValueOnce(new Error('offline'));

    await press(copy.presenter.next);

    expect(button(copy.presenter.previous)).toBeEnabled();
  });

  it('keeps the error region mounted, so screen readers announce the message when it appears', async () => {
    const { backend } = await presenter({ phase: 'survey', revision: 1, closed: false });
    const region = screen.getByTestId('command-status');
    expect(region).toHaveProp('accessibilityLiveRegion', 'polite');
    backend.setPhase.mockRejectedValueOnce(new Error('offline'));

    await press(copy.presenter.next);

    expect(screen.getByTestId('command-status')).toHaveTextContent(copy.presenter.commandFailed);
  });

  it('reads the phase after a failed command too, since the server may have applied it', async () => {
    const { backend } = await presenter({ phase: 'survey', revision: 1, closed: false });
    // The reply is lost on the way back, but the server moved to candidates.
    backend.setPhase.mockRejectedValueOnce(new Error('network'));
    let deliver: (row: unknown) => void = () => undefined;
    backend.fetchPhaseRow.mockReturnValueOnce(new Promise((resolve) => (deliver = resolve)));

    await press(copy.presenter.next);
    expect(screen.getByText(copy.presenter.commandFailed)).toBeOnTheScreen();
    expect(button(copy.presenter.previous)).toBeDisabled();

    await act(async () => deliver({ phase: 'candidates', revision: 2, closed: false }));
    await press(copy.presenter.previous);

    expect(backend.setPhase.mock.calls).toEqual([
      ['code-1', 'survey', 'candidates'],
      ['code-1', 'candidates', 'survey'],
    ]);
  });

  it('says when the server refuses a command, and clears it on the next success', async () => {
    const { backend } = await presenter({ phase: 'survey', revision: 1, closed: false });
    backend.setPhase.mockRejectedValueOnce(new Error('invalid presenter code'));

    await press(copy.presenter.next);
    expect(screen.getByText(copy.presenter.commandFailed)).toBeOnTheScreen();

    await press(copy.presenter.next);
    expect(screen.queryByText(copy.presenter.commandFailed)).toBeNull();
  });
});

describe('live reactions on the big screen', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const flying = (emoji: string) => screen.queryAllByText(emoji).length;

  it('flies over the whole screen, on top of everything, without blocking the buttons', async () => {
    await presenter({ phase: 'waiting', revision: 0, closed: false });

    expect(screen.getByTestId('reaction-overlay')).toHaveStyle({
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      pointerEvents: 'none',
      overflow: 'hidden',
    });
  });

  it('flies one emoji per tap and removes each only at the end of its flight', async () => {
    const { react, live } = await presenter({ phase: 'waiting', revision: 0, closed: false });

    await act(async () => react({ '🔥': 3 }));
    expect(flying('🔥')).toBe(3);

    await act(async () => jest.advanceTimersByTime(2000));
    // Every kind of redraw of the big screen, mid-flight.
    await act(async () => react({ '❤️': 1 }));
    await act(async () => live().onConnectedDevicesChange(7));
    await act(async () => live().onPhaseRow({ phase: 'survey', revision: 1, closed: false }));
    expect(flying('🔥')).toBe(3);

    // The latest one leaves at 500 ms and flies at most 4 s: restarted at 2 s it would still fly.
    await act(async () => jest.advanceTimersByTime(2600));
    expect(flying('🔥')).toBe(0);
    expect(flying('❤️')).toBe(1);

    await act(async () => jest.advanceTimersByTime(2000));
    expect(flying('❤️')).toBe(0);
  });

  it('flies at most 40 emoji at once and drops the rest', async () => {
    const { react } = await presenter({ phase: 'waiting', revision: 0, closed: false });

    for (let i = 0; i < 5; i++) await act(async () => react({ '👏': 10 }));

    expect(flying('👏')).toBe(40);
  });

  it('never redraws the QR, the counts or the buttons for a reaction', async () => {
    const { react } = await presenter({ phase: 'waiting', revision: 0, closed: false });
    const qrRenders = jest.mocked(renderSVG).mock.calls.length;

    await act(async () => react({ '😂': 2 }));

    expect(jest.mocked(renderSVG).mock.calls.length).toBe(qrRenders);
  });

  it('stops listening when the big screen goes away', async () => {
    const { stopReactions } = await presenter({ phase: 'waiting', revision: 0, closed: false });

    await act(async () => screen.unmount());

    expect(stopReactions).toHaveBeenCalled();
  });
});
