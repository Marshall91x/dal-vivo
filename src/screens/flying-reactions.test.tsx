import { act, render, screen } from '@testing-library/react-native';

import { fakeTalkBackend } from '../testing/fake-talk-backend';
import { FlyingReactions, maxFlying } from './flying-reactions';

describe('FlyingReactions', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('keeps an emoji in flight across re-renders and removes it only when the animation ends', async () => {
    const { backend, react } = fakeTalkBackend();
    const view = await render(<FlyingReactions backend={backend} />);
    await act(() => react({ '🔥': 1 }));
    await act(() => jest.advanceTimersByTime(100));
    expect(screen.getAllByTestId('flying-reaction')).toHaveLength(1);
    await view.rerender(<FlyingReactions backend={backend} />);
    await act(() => react({ '👏': 1 }));
    await act(() => jest.advanceTimersByTime(1500));
    expect(screen.getAllByTestId('flying-reaction')).toHaveLength(2);
    await act(() => jest.advanceTimersByTime(5000));
    expect(screen.queryAllByTestId('flying-reaction')).toHaveLength(0);
  });

  it('flies N emojis for N taps, at most 40 at once', async () => {
    const { backend, react } = fakeTalkBackend();
    await render(<FlyingReactions backend={backend} />);
    await act(() => {
      for (let i = 0; i < 5; i++) react({ '🔥': 10 });
    });
    await act(() => jest.advanceTimersByTime(1000));
    expect(screen.getAllByTestId('flying-reaction')).toHaveLength(maxFlying);
  });
});
