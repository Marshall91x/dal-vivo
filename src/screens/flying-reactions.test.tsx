import { act, render, screen } from '@testing-library/react-native';

import { fakeTalkBackend } from '../testing/fake-talk-backend';
import { FlyingReactions, maxFlying } from './flying-reactions';

const flying = () => screen.queryAllByTestId('flying-reaction');

describe('FlyingReactions', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    // Flights last 3.5 s: deterministic durations and positions.
    jest.spyOn(Math, 'random').mockReturnValue(0.5);
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('flies N emojis for N taps, staggered across 500 ms', async () => {
    const { backend, react } = fakeTalkBackend();
    await render(<FlyingReactions backend={backend} />);
    await act(async () => {});

    await act(async () => {
      react({ '🔥': 4 });
    });
    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(flying()).toHaveLength(1);
    await act(async () => {
      jest.advanceTimersByTime(500);
    });
    expect(flying()).toHaveLength(4);
  });

  it('keeps a flight going through re-renders and removes it only when it lands', async () => {
    const { backend, react } = fakeTalkBackend();
    const view = await render(<FlyingReactions backend={backend} />);
    await act(async () => {});
    await act(async () => {
      react({ '👏': 1 });
    });
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    const first = flying()[0];

    // A new reaction and a parent render mid-flight.
    await act(async () => {
      react({ '😂': 1 });
    });
    await view.rerender(<FlyingReactions backend={backend} />);
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(flying()).toContain(first);

    // Removed only once its flight has ended.
    await act(async () => {
      jest.advanceTimersByTime(20000);
    });
    expect(flying()).toHaveLength(0);
  });

  it('drops new emojis above 40 in flight', async () => {
    const { backend, react } = fakeTalkBackend();
    await render(<FlyingReactions backend={backend} />);
    await act(async () => {});

    await act(async () => {
      for (let i = 0; i < 5; i++) react({ '👏': 10 });
    });
    await act(async () => {
      jest.advanceTimersByTime(600);
    });
    expect(flying()).toHaveLength(maxFlying);
  });
});
