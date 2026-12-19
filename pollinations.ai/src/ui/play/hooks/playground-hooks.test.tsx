import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAgentRun } from "./use-agent-run";
import { useModelStats } from "./use-model-stats";
import {
    connectionDropped,
    generationErrorMessage,
    useReconnectingRun,
} from "./use-reconnecting-run";
import { useRecordingState } from "./use-recording-state";
import { useReferenceMedia } from "./use-reference-media";

const agentChat = vi.hoisted(() => ({
    chat: {
        busy: false,
        draft: "hello",
        send: vi.fn(),
        stop: vi.fn(),
    },
}));

vi.mock("./use-agent-chat", () => ({
    useAgentChat: () => agentChat.chat,
}));

async function mountHook<T>(hook: () => T) {
    let value!: T;
    function Harness() {
        value = hook();
        return null;
    }
    let renderer!: ReactTestRenderer;
    await act(async () => {
        renderer = create(<Harness />);
    });
    return {
        get current() {
            return value;
        },
        unmount: async () => {
            await act(async () => renderer.unmount());
        },
    };
}

beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    agentChat.chat.busy = false;
    agentChat.chat.send.mockClear();
    agentChat.chat.stop.mockClear();
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe("useReconnectingRun", () => {
    it("retries a dropped connection and reports each attempt", async () => {
        vi.stubGlobal("document", {
            visibilityState: "visible",
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
        });
        const onRetry = vi.fn();
        const hook = await mountHook(() =>
            useReconnectingRun({
                attempts: 3,
                delayMs: () => 0,
                onRetry,
            }),
        );
        let calls = 0;
        const request = vi.fn(async () => {
            calls += 1;
            if (calls < 3) throw new TypeError("Failed to fetch");
            return "ready";
        });
        let result: string | undefined;
        await act(async () => {
            result = await hook.current(request);
        });
        expect(result).toBe("ready");
        expect(request).toHaveBeenCalledTimes(3);
        expect(onRetry.mock.calls).toEqual([
            [2, 3],
            [3, 3],
        ]);
        await hook.unmount();
    });

    it("never retries a service answer and stops after the last attempt", async () => {
        vi.stubGlobal("document", {
            visibilityState: "visible",
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
        });
        const onRetry = vi.fn();
        const hook = await mountHook(() =>
            useReconnectingRun({ attempts: 2, delayMs: () => 0, onRetry }),
        );
        const serviceError = new Error("Service unavailable");
        const serviceRequest = vi.fn(async () => Promise.reject(serviceError));
        let caught: unknown;
        await act(async () => {
            try {
                await hook.current(serviceRequest);
            } catch (error) {
                caught = error;
            }
        });
        expect(caught).toBe(serviceError);
        expect(serviceRequest).toHaveBeenCalledOnce();
        expect(onRetry).not.toHaveBeenCalled();

        let calls = 0;
        const droppedRequest = vi.fn(async () => {
            calls += 1;
            throw new TypeError("Load failed");
        });
        let finalError: unknown;
        await act(async () => {
            try {
                await hook.current(droppedRequest);
            } catch (error) {
                finalError = error;
            }
        });
        expect(calls).toBe(2);
        expect(finalError).toBeInstanceOf(TypeError);
        expect(onRetry).toHaveBeenCalledExactlyOnceWith(2, 2);
        await hook.unmount();
    });

    it("recognizes dropped connections and explains them", () => {
        expect(connectionDropped(new TypeError("Failed to fetch"))).toBe(true);
        expect(connectionDropped(new TypeError("Load failed"))).toBe(true);
        expect(connectionDropped(new Error("Load failed"))).toBe(false);
        expect(
            generationErrorMessage(new TypeError("Failed to fetch"), true),
        ).toContain("reuse the same seed");
        expect(generationErrorMessage(new Error("Bad model"), true)).toBe(
            "Bad model",
        );
    });
});

describe("Playground state hooks", () => {
    it("useReferenceMedia groups, adds, removes and frames files", async () => {
        const image = new File(["img"], "image.png", { type: "image/png" });
        const audio = new File(["aud"], "clip.wav", { type: "audio/wav" });
        const first = new File(["f1"], "first.png", { type: "image/png" });
        const second = new File(["f2"], "last.png", { type: "image/png" });
        const initial = {
            referenceImages: [] as File[],
            videoReferences: [],
            audioFiles: [audio],
        };
        const hook = await mountHook(() => useReferenceMedia(initial));
        expect(hook.current.audioFiles).toEqual([audio]);
        expect(hook.current.videoReferences).toEqual({
            image: [],
            video: [],
            audio: [],
        });

        act(() => hook.current.addVideoReferences("image", [image]));
        expect(hook.current.referenceQueue).toHaveLength(1);
        expect(hook.current.videoReferences.image).toEqual([image]);
        const item = hook.current.referenceQueue[0];

        act(() => hook.current.removeReference(item));
        expect(hook.current.referenceQueue).toHaveLength(0);

        act(() => hook.current.setFrameImage(0, [first]));
        act(() => hook.current.setFrameImage(1, [second]));
        expect(hook.current.referenceImages).toEqual([first, second]);
        act(() => hook.current.setFrameImage(0, []));
        expect(hook.current.referenceImages).toEqual([]);
        await hook.unmount();
    });

    it("useRecordingState combines audio and video flags", async () => {
        const hook = await mountHook(() => useRecordingState());
        expect(hook.current.recording).toBe(false);
        act(() => hook.current.setRecordingAudio(true));
        expect(hook.current).toMatchObject({
            recordingAudio: true,
            recordingVideo: false,
            recording: true,
        });
        act(() => hook.current.setRecordingAudio(false));
        act(() => hook.current.setRecordingVideo(true));
        expect(hook.current).toMatchObject({
            recordingAudio: false,
            recordingVideo: true,
            recording: true,
        });
        await hook.unmount();
    });

    it("useModelStats loads stats and falls back to an empty list", async () => {
        const stats = [{ model: "m1", avg_cost_usd: 0.01 }];
        const fetchMock = vi.fn(async (_input: unknown) => ({
            json: async () => ({ data: stats }),
        }));
        vi.stubGlobal("fetch", fetchMock);
        const hook = await mountHook(() => {
            const value = useModelStats();
            return value;
        });
        await act(async () => {
            await Promise.resolve();
            await Promise.resolve();
        });
        expect(fetchMock).toHaveBeenCalledOnce();
        expect(String(fetchMock.mock.calls[0]?.[0])).toContain("/models/stats");
        expect(hook.current).toEqual(stats);
        await hook.unmount();

        vi.stubGlobal(
            "fetch",
            vi.fn(async (_input: unknown) => ({ json: async () => ({}) })),
        );
        const empty = await mountHook(() => useModelStats());
        await act(async () => {
            await Promise.resolve();
            await Promise.resolve();
        });
        expect(empty.current).toEqual([]);
        await empty.unmount();
    });

    it("useAgentRun sends or stops and clears inputs after a send", async () => {
        const onSent = vi.fn();
        const hook = await mountHook(() =>
            useAgentRun({
                agentId: "agent",
                upload: async () => "https://example.test/a.png",
                onSent,
            }),
        );
        const files = [new File(["x"], "a.png", { type: "image/png" })];
        act(() => hook.current.run("hello", files));
        expect(agentChat.chat.send).toHaveBeenCalledExactlyOnceWith(
            "hello",
            files,
        );
        expect(onSent).toHaveBeenCalledOnce();

        agentChat.chat.busy = true;
        await hook.unmount();
        const busy = await mountHook(() =>
            useAgentRun({
                agentId: "agent",
                upload: async () => "https://example.test/a.png",
                onSent,
            }),
        );
        act(() => busy.current.run("stop me", files));
        expect(agentChat.chat.stop).toHaveBeenCalledOnce();
        expect(agentChat.chat.send).toHaveBeenCalledOnce();
        expect(onSent).toHaveBeenCalledOnce();
        await busy.unmount();
    });
});
