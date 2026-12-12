import { act, render, screen } from '@testing-library/react-native';
import { useFonts } from 'expo-font';

import App from './App';
import { copy } from './src/copy';

const pending = (_code: string) => new Promise<boolean>(() => undefined);
const mockCheckPresenterCode = jest.fn(pending);

jest.mock('expo-font', () => ({ useFonts: jest.fn(() => [false, null]) }));

jest.mock('./src/talk-backend', () => ({
  getTalkBackend: () => ({
    fetchPhaseRow: () => new Promise(() => undefined),
    connect: () => () => undefined,
    checkPresenterCode: mockCheckPresenterCode,
    listenReactions: () => () => undefined,
  }),
}));

// Jest has no browser: stand in for the page the app reads the presenter link from.
const listeners = new Map<string, () => void>();
const stored = new Map<string, string>();
const location = { origin: 'https://dalvivo.vercel.app', hash: '', pathname: '/', search: '' };
const page = {
  location,
  history: { replaceState: jest.fn(() => (location.hash = '')) },
  sessionStorage: {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
    removeItem: (key: string) => void stored.delete(key),
  },
  addEventListener: (type: string, listener: () => void) => listeners.set(type, listener),
  removeEventListener: (type: string) => listeners.delete(type),
};

const openLink = (hash: string) => (page.location.hash = hash);
const pasteLink = async (hash: string) => {
  openLink(hash);
  await act(async () => listeners.get('hashchange')?.());
};

beforeEach(() => {
  for (const [key, value] of Object.entries(page)) {
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  page.location.hash = '';
  stored.clear();
  listeners.clear();
  mockCheckPresenterCode.mockReset().mockImplementation(pending);
});
afterEach(() => {
  for (const key of Object.keys(page)) delete (globalThis as Record<string, unknown>)[key];
});

describe('App', () => {
  it('connects before showing any phase', async () => {
    await render(<App />);

    expect(screen.getByLabelText(copy.connecting)).toBeOnTheScreen();
    expect(mockCheckPresenterCode).not.toHaveBeenCalled();
  });

  it('opens the presenter view from the secret link, checking the code on the server', async () => {
    openLink('#presenter=code-1');
    await render(<App />);

    expect(mockCheckPresenterCode).toHaveBeenCalledWith('code-1');
    expect(page.history.replaceState).toHaveBeenCalled();
  });

  it('switches to the presenter view when the link is pasted into a tab already open', async () => {
    await render(<App />);

    await pasteLink('#presenter=code-1');

    expect(mockCheckPresenterCode).toHaveBeenCalledWith('code-1');
  });

  it('accepts the right link pasted into a tab that refused a wrong one', async () => {
    mockCheckPresenterCode.mockImplementation((code) => Promise.resolve(code === 'code-1'));
    openLink('#presenter=wrong');
    await render(<App />);
    await act(async () => {});
    expect(screen.getByRole('header', { name: copy.presenter.invalidLink })).toBeOnTheScreen();
    // Forgotten, so a reload of this tab shows the public page again.
    expect(stored.size).toBe(0);

    await pasteLink('#presenter=code-1');

    expect(mockCheckPresenterCode).toHaveBeenLastCalledWith('code-1');
    expect(screen.queryByText(copy.presenter.invalidLink)).toBeNull();
  });

  it('loads the talk typeface with its real regular, bold and extrabold weights', async () => {
    await render(<App />);

    expect(useFonts).toHaveBeenCalledWith([
      {
        fontFamily: 'Inter',
        fontDefinitions: [400, 700, 800].map((weight) =>
          expect.objectContaining({ weight }),
        ),
      },
    ]);
  });

  it('stops listening to the address bar when the app goes away', async () => {
    const { unmount } = await render(<App />);
    expect(listeners.has('hashchange')).toBe(true);

    await act(async () => unmount());

    expect(listeners.has('hashchange')).toBe(false);
  });
});
