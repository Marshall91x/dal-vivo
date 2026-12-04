import { render, screen } from '@testing-library/react-native';

import App from './App';
import { copy } from './src/copy';

jest.mock('./src/talk-backend', () => ({
  getTalkBackend: () => ({
    fetchPhaseRow: () => new Promise(() => undefined),
    connect: () => () => undefined,
  }),
}));

describe('App', () => {
  it('connects before showing any phase', async () => {
    await render(<App />);

    expect(screen.getByLabelText(copy.connecting)).toBeOnTheScreen();
  });
});
