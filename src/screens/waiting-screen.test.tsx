import { render, screen } from '@testing-library/react-native';

import { WaitingScreen } from './waiting-screen';

describe('WaitingScreen', () => {
  it('tells the audience the talk is about to start', async () => {
    await render(<WaitingScreen />);

    expect(screen.getByRole('header', { name: 'Il talk sta per iniziare' })).toBeOnTheScreen();
  });

  it('promises anonymous votes deleted after the talk', async () => {
    await render(<WaitingScreen />);

    expect(screen.getByText('Voti anonimi, cancellati dopo il talk')).toBeOnTheScreen();
  });
});
