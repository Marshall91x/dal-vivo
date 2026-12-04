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
  it('opens on the waiting screen', async () => {
    await render(<App />);

    expect(screen.getByRole('header', { name: copy.waiting.title })).toBeOnTheScreen();
  });
});
