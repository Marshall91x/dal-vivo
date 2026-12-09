import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { copy } from '../copy';
import { reactions } from '../reactions';
import { fakeTalkBackend } from '../testing/fake-talk-backend';
import { FlyingReactions, ReactionBar } from './reaction-bar';

describe('ReactionBar', () => {
  it('offers the five fixed emoji', async () => {
    const { backend } = fakeTalkBackend();
    await render(<ReactionBar backend={backend} />);

    for (const reaction of reactions) {
      expect(screen.getByRole('button', { name: copy.reactions.send(reaction) })).toBeOnTheScreen();
    }
  });

  it('sends at most one reaction a second', async () => {
    jest.useFakeTimers({ now: 0 });
    try {
      const { backend } = fakeTalkBackend();
      await render(<ReactionBar backend={backend} />);
      const fire = () =>
        fireEvent.press(screen.getByRole('button', { name: copy.reactions.send('🔥') }));

      await fire();
      await fire();
      jest.setSystemTime(1000);
      await fire();

      expect(backend.sendReaction.mock.calls).toEqual([['🔥'], ['🔥']]);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('FlyingReactions', () => {
  it('shows each reaction, then forgets it once it has flown away', async () => {
    jest.useFakeTimers();
    try {
      const { backend, react } = fakeTalkBackend();
      await render(<FlyingReactions backend={backend} />);

      await act(async () => react('😂'));
      expect(screen.getByText('😂', { includeHiddenElements: true })).toBeOnTheScreen();

      await act(async () => jest.advanceTimersByTime(3000));
      expect(screen.queryByText('😂', { includeHiddenElements: true })).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });
});
