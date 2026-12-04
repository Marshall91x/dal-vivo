import { render, screen } from '@testing-library/react-native';

import { PhaseScreen } from './phase-screen';

describe('PhaseScreen', () => {
  it('announces the phase title as a heading', async () => {
    await render(<PhaseScreen title="Sondaggio" />);

    expect(screen.getByRole('header', { name: 'Sondaggio' })).toBeOnTheScreen();
  });
});
