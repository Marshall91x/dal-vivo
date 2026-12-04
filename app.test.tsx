import { render, screen } from '@testing-library/react-native';

import App from './App';
import { copy } from './src/copy';

let mockPresenterCode: string | null = null;
const mockCheckPresenterCode = jest.fn(() => new Promise<boolean>(() => undefined));

jest.mock('./src/talk-backend', () => ({
  getTalkBackend: () => ({
    fetchPhaseRow: () => new Promise(() => undefined),
    connect: () => () => undefined,
    checkPresenterCode: mockCheckPresenterCode,
  }),
}));
jest.mock('./src/presenter-code', () => ({ takePresenterCode: () => mockPresenterCode }));

// The presenter view builds the QR from the page origin, which Jest has no browser for.
beforeAll(() => {
  Object.defineProperty(globalThis, 'location', {
    configurable: true,
    value: { origin: 'https://dalvivo.vercel.app' },
  });
});
afterAll(() => {
  delete (globalThis as { location?: unknown }).location;
});

describe('App', () => {
  it('connects before showing any phase', async () => {
    mockPresenterCode = null;
    await render(<App />);

    expect(screen.getByLabelText(copy.connecting)).toBeOnTheScreen();
    expect(mockCheckPresenterCode).not.toHaveBeenCalled();
  });

  it('opens the presenter view from the secret link, checking the code on the server', async () => {
    mockPresenterCode = 'code-1';
    await render(<App />);

    expect(mockCheckPresenterCode).toHaveBeenCalledWith('code-1');
  });
});
