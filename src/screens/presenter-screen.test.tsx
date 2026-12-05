import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Dimensions } from 'react-native';
import { renderSVG } from 'uqr';

import { copy } from '../copy';
import { fakeTalkBackend } from '../testing/fake-talk-backend';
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

  it('follows the talk without counting itself among the connected devices', async () => {
    const { backend } = await presenter({ phase: 'waiting', revision: 0, closed: false });

    expect(backend.connect).toHaveBeenCalledWith(null, expect.anything());
  });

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
        uri: `data:image/svg+xml;utf8,${jest.mocked(renderSVG).mock.results[0].value}`,
      });
      expect(screen.getByText('dalvivo.vercel.app')).toBeOnTheScreen();
      expect(screen.getByText(copy.phaseTitles.waiting)).toBeOnTheScreen();
    });

    it('makes the QR huge: 55% of the shorter side of the screen', async () => {
      jest
        .spyOn(Dimensions, 'get')
        .mockReturnValue({ width: 1920, height: 1080, scale: 1, fontScale: 1 });
      await presenter({ phase: 'waiting', revision: 0, closed: false });

      expect(screen.getByLabelText(copy.presenter.scanHint)).toHaveStyle({
        width: 594,
        height: 594,
      });
      jest.restoreAllMocks();
    });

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

      expect(backend.setPhase).toHaveBeenCalledWith('code-1', 'survey');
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

      expect(backend.setPhase.mock.calls).toEqual([
        ['code-1', 'waiting'],
        ['code-1', 'candidates'],
      ]);
    });

    it('closes the phase once, then says it is closed', async () => {
      const { backend, live } = await presenter({
        phase: 'candidates',
        revision: 2,
        closed: false,
      });

      await press(copy.presenter.close);
      expect(backend.closePhase).toHaveBeenCalledWith('code-1');

      await act(async () => live().onPhaseRow({ phase: 'candidates', revision: 3, closed: true }));
      expect(screen.getByText(copy.presenter.closed)).toBeOnTheScreen();
      expect(button(copy.presenter.close)).toBeDisabled();
    });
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

  it('runs one command at a time, so a slow request cannot land after a newer one', async () => {
    const { backend } = await presenter({ phase: 'survey', revision: 1, closed: false });
    let finish: () => void = () => undefined;
    backend.setPhase.mockReturnValueOnce(new Promise<void>((resolve) => (finish = resolve)));

    // Both presses land before React renders the disabled buttons: call the two handlers at once.
    const next = button(copy.presenter.next).props.onClick;
    const close = button(copy.presenter.close).props.onClick;
    await act(async () => {
      next({});
      close({});
    });
    expect(backend.setPhase).toHaveBeenCalledTimes(1);
    expect(backend.closePhase).not.toHaveBeenCalled();
    expect(button(copy.presenter.previous)).toBeDisabled();
    expect(button(copy.presenter.reset)).toBeDisabled();

    await act(async () => finish());
    expect(button(copy.presenter.previous)).toBeEnabled();
  });

  it('waits for the new phase before taking the next command, so none starts from a stale phase', async () => {
    const { backend } = await presenter({ phase: 'survey', revision: 1, closed: false });
    let deliver: (row: unknown) => void = () => undefined;
    backend.fetchPhaseRow.mockReturnValueOnce(new Promise((resolve) => (deliver = resolve)));

    // The command succeeds, but neither realtime nor the re-read has brought the new phase yet.
    await press(copy.presenter.next);
    await press(copy.presenter.previous);
    expect(backend.setPhase.mock.calls).toEqual([['code-1', 'candidates']]);
    expect(button(copy.presenter.previous)).toBeDisabled();

    await act(async () => deliver({ phase: 'candidates', revision: 2, closed: false }));
    await press(copy.presenter.previous);

    expect(backend.setPhase.mock.calls).toEqual([
      ['code-1', 'candidates'],
      ['code-1', 'survey'],
    ]);
  });

  it('keeps the commands locked and reads again when the read after a command fails', async () => {
    jest.useFakeTimers();
    try {
      const { backend } = await presenter({ phase: 'survey', revision: 1, closed: false });
      backend.fetchPhaseRow
        .mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValueOnce({ phase: 'candidates', revision: 2, closed: false });

      await press(copy.presenter.next);
      await press(copy.presenter.previous);
      expect(backend.setPhase.mock.calls).toEqual([['code-1', 'candidates']]);

      await act(async () => jest.advanceTimersByTime(3000));
      await press(copy.presenter.previous);

      expect(backend.setPhase.mock.calls).toEqual([
        ['code-1', 'candidates'],
        ['code-1', 'survey'],
      ]);
    } finally {
      jest.useRealTimers();
    }
  });

  it('stops reading again once the screen is gone', async () => {
    jest.useFakeTimers();
    try {
      const { backend } = fakeTalkBackend([{ phase: 'survey', revision: 1, closed: false }]);
      const { unmount } = await render(
        <PresenterScreen
          backend={backend}
          code="code-1"
          publicUrl={publicUrl}
          onInvalidCode={onInvalidCode}
        />,
      );
      await act(async () => {});
      backend.fetchPhaseRow.mockRejectedValue(new Error('offline'));
      await press(copy.presenter.next);
      const reads = backend.fetchPhaseRow.mock.calls.length;

      await act(async () => unmount());
      await act(async () => jest.advanceTimersByTime(30000));

      expect(backend.fetchPhaseRow).toHaveBeenCalledTimes(reads);
    } finally {
      jest.useRealTimers();
    }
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
      ['code-1', 'candidates'],
      ['code-1', 'survey'],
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
