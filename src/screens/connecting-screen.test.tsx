import { render, screen } from '@testing-library/react-native';

import { copy } from '../copy';
import { ConnectingScreen } from './connecting-screen';

describe('ConnectingScreen', () => {
  it('announces that the app is connecting', async () => {
    await render(<ConnectingScreen />);

    expect(screen.getByLabelText(copy.connecting)).toBeOnTheScreen();
  });
});
