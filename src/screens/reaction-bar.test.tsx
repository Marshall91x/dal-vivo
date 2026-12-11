import { fireEvent, render, screen } from '@testing-library/react-native';

import { copy } from '../copy';
import { fakeTalkBackend } from '../testing/fake-talk-backend';
import { ReactionBar } from './reaction-bar';

describe('ReactionBar', () => {
  it('sends at most one reaction per second', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(10_000);
    const { backend } = fakeTalkBackend();
    await render(<ReactionBar backend={backend} />);
    const fire = screen.getByLabelText(copy.reactions.send('🔥'));

    await fireEvent.press(fire);
    now.mockReturnValue(10_999);
    await fireEvent.press(screen.getByLabelText(copy.reactions.send('👏')));
    expect(backend.sendReaction.mock.calls).toEqual([['🔥']]);

    now.mockReturnValue(11_000);
    await fireEvent.press(fire);
    expect(backend.sendReaction.mock.calls).toEqual([['🔥'], ['🔥']]);
    now.mockRestore();
  });
});
