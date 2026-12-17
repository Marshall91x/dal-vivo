import { act, renderHook } from "@testing-library/react-native";
import { AppState, type AppStateStatus } from "react-native";

import { fakeTalkBackend } from "./testing/fake-talk-backend";
import { useTalk } from "./use-talk";

// The preset mocks AppState: grab the listener the hook registered.
function appStateListener(): (state: AppStateStatus) => void {
  const calls = jest.mocked(AppState.addEventListener).mock.calls;
  const [event, listener] = calls[calls.length - 1];
  expect(event).toBe("change");
  return listener;
}

const render = async (
  backend: ReturnType<typeof fakeTalkBackend>["backend"],
) => {
  const hook = await renderHook(() => useTalk(backend, "device-1"));
  await act(async () => {});
  return hook;
};

describe("useTalk", () => {
  it("reads the current phase on mount, even before realtime connects", async () => {
    const { backend } = fakeTalkBackend([
      { phase: "survey", revision: 1, closed: false },
    ]);

    const { result } = await render(backend);

    expect(result.current.phase).toBe("survey");
    expect(backend.connect).toHaveBeenCalledWith("device-1", expect.anything());
  });

  it("knows no phase while the first read is pending", async () => {
    const { backend } = fakeTalkBackend();
    backend.fetchPhaseRow.mockReturnValue(new Promise(() => undefined));

    const { result } = await render(backend);

    expect(result.current.phase).toBeNull();
  });

  it("switches phase on a realtime change without reloading", async () => {
    const { backend, live } = fakeTalkBackend([
      { phase: "waiting", revision: 0, closed: false },
    ]);
    const { result } = await render(backend);

    await act(async () =>
      live().onPhaseRow({ phase: "candidates", revision: 2, closed: false }),
    );

    expect(result.current.phase).toBe("candidates");
  });

  it("re-reads the phase after a rejoin and catches the change it missed offline", async () => {
    const { backend, live } = fakeTalkBackend([
      { phase: "waiting", revision: 0, closed: false },
      { phase: "reveal", revision: 3, closed: false },
    ]);
    const { result } = await render(backend);

    await act(async () => live().onSubscribed());

    expect(result.current.phase).toBe("reveal");
  });

  it("re-reads the phase when the phone comes back to the page", async () => {
    const { backend } = fakeTalkBackend([
      { phase: "waiting", revision: 0, closed: false },
      { phase: "candidates", revision: 2, closed: false },
    ]);
    const { result } = await render(backend);

    await act(async () => appStateListener()("active"));

    expect(result.current.phase).toBe("candidates");
  });

  it("does not re-read when the page goes to the background", async () => {
    const { backend } = fakeTalkBackend([
      { phase: "waiting", revision: 0, closed: false },
    ]);
    await render(backend);

    await act(async () => appStateListener()("background"));

    expect(backend.fetchPhaseRow).toHaveBeenCalledTimes(1);
  });

  it("keeps the newer phase when a slow read returns an older revision", async () => {
    let resolveRead: (row: unknown) => void = () => undefined;
    const { backend, live } = fakeTalkBackend();
    backend.fetchPhaseRow.mockImplementationOnce(
      () => new Promise((resolve) => (resolveRead = resolve)),
    );
    const { result } = await render(backend);

    await act(async () =>
      live().onPhaseRow({ phase: "candidates", revision: 2, closed: false }),
    );
    await act(async () =>
      resolveRead({ phase: "survey", revision: 1, closed: false }),
    );

    expect(result.current.phase).toBe("candidates");
  });

  it("survives a failed read and recovers on the next rejoin", async () => {
    const { backend, live } = fakeTalkBackend([
      { phase: "survey", revision: 1, closed: false },
    ]);
    backend.fetchPhaseRow.mockRejectedValueOnce(new Error("offline"));
    const { result } = await render(backend);
    expect(result.current.phase).toBeNull();

    await act(async () => live().onSubscribed());

    expect(result.current.phase).toBe("survey");
  });

  it("exposes whether the presenter closed the phase", async () => {
    const { backend, live } = fakeTalkBackend([
      { phase: "survey", revision: 1, closed: false },
    ]);
    const { result } = await render(backend);
    expect(result.current.closed).toBe(false);

    await act(async () =>
      live().onPhaseRow({ phase: "survey", revision: 2, closed: true }),
    );

    expect(result.current.closed).toBe(true);
  });

  it("passes a null device id through, so the big screen watches without being counted", async () => {
    const { backend } = fakeTalkBackend();

    await renderHook(() => useTalk(backend, null));

    expect(backend.connect).toHaveBeenCalledWith(null, expect.anything());
  });

  it("refreshes on demand and resolves once the new phase is applied", async () => {
    const { backend } = fakeTalkBackend([
      { phase: "waiting", revision: 0, closed: false },
      { phase: "survey", revision: 1, closed: false },
    ]);
    const { result } = await render(backend);

    await act(async () => result.current.refresh());

    expect(result.current.phase).toBe("survey");
  });

  it("exposes the number of connected devices", async () => {
    const { backend, live } = fakeTalkBackend();
    const { result } = await render(backend);

    await act(async () => live().onConnectedDevicesChange(42));

    expect(result.current.connectedDevices).toBe(42);
  });

  it("disconnects and stops listening on unmount", async () => {
    const { backend, disconnect } = fakeTalkBackend();
    const { unmount } = await render(backend);
    const subscription = jest
      .mocked(AppState.addEventListener)
      .mock.results.at(-1)?.value;

    await act(async () => unmount());

    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(subscription.remove).toHaveBeenCalledTimes(1);
  });
});
