import type { ModelInfo } from "@pollinations/sdk";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCopyToClipboard } from "./use-copy-to-clipboard.ts";
import { useDocumentFileDropGuard } from "./use-document-file-drop-guard.ts";
import { useElapsedSeconds } from "./use-elapsed-seconds.ts";
import { useFileField } from "./use-file-field.ts";
import { useFileMediaKind } from "./use-file-media-kind.ts";
import { useFileThumbnail } from "./use-file-thumbnail.ts";
import { useHideOnScroll } from "./use-hide-on-scroll.ts";
import { useMediaPlayback } from "./use-media-playback.ts";
import { useMediaRecorder } from "./use-media-recorder.ts";
import { useMicLevel } from "./use-mic-level.ts";
import { modelCategoryLabel, useModelOptions } from "./use-model-options.ts";
import { useObjectUrl } from "./use-object-url.ts";
import { useOnline } from "./use-online.ts";
import { useScrollLock } from "./use-scroll-lock.ts";
import { useVideoPlayback } from "./use-video-playback.ts";

async function mountHook<T>(
    hook: () => T,
    options?: Parameters<typeof create>[1],
    renderCanvas = false,
) {
    let value!: T;
    function Harness() {
        value = hook();
        if (renderCanvas)
            return (
                <canvas
                    ref={
                        (
                            value as unknown as {
                                canvasRef: React.RefObject<HTMLCanvasElement>;
                            }
                        ).canvasRef
                    }
                />
            );
        return null;
    }
    let renderer!: ReactTestRenderer;
    await act(async () => {
        renderer = create(<Harness />, options);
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
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe("browser and environment hooks", () => {
    it("useOnline follows online and offline events", async () => {
        vi.stubGlobal("window", new EventTarget());
        vi.stubGlobal("navigator", { onLine: false });
        const hook = await mountHook(() => useOnline());
        expect(hook.current).toBe(false);

        await act(async () => {
            vi.stubGlobal("navigator", { onLine: true });
            window.dispatchEvent(new Event("online"));
        });
        expect(hook.current).toBe(true);

        await act(async () => {
            vi.stubGlobal("navigator", { onLine: false });
            window.dispatchEvent(new Event("offline"));
        });
        expect(hook.current).toBe(false);
        await hook.unmount();
    });

    it("useScrollLock locks and restores body and document overflow", async () => {
        const body = { style: { overflow: "visible" } };
        const documentElement = { style: { overflow: "scroll" } };
        vi.stubGlobal("document", { body, documentElement });
        const hook = await mountHook(() => {
            useScrollLock();
            return null;
        });
        expect(body.style.overflow).toBe("hidden");
        expect(documentElement.style.overflow).toBe("hidden");
        await hook.unmount();
        expect(body.style.overflow).toBe("visible");
        expect(documentElement.style.overflow).toBe("scroll");
    });

    it("useDocumentFileDropGuard shares the document listener pair", async () => {
        const document = {
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
        };
        vi.stubGlobal("document", document);
        const hook = await mountHook(() => {
            useDocumentFileDropGuard();
            return null;
        });
        expect(document.addEventListener).toHaveBeenCalledTimes(2);
        await hook.unmount();
        expect(document.removeEventListener).toHaveBeenCalledTimes(2);
    });

    it("useHideOnScroll hides down, reveals up and on focus", async () => {
        let frame: ((time: number) => void) | null = null;
        const win = Object.assign(new EventTarget(), {
            scrollY: 0,
            requestAnimationFrame: (callback: (time: number) => void) => {
                frame = callback;
                return 1;
            },
            cancelAnimationFrame: vi.fn(),
        });
        vi.stubGlobal("window", win);
        async function scrollTo(y: number) {
            win.scrollY = y;
            await act(async () => {
                win.dispatchEvent(new Event("scroll"));
                frame?.(0);
                frame = null;
            });
        }
        const hook = await mountHook(() => useHideOnScroll({ enabled: true }));
        expect(hook.current.hidden).toBe(false);

        await scrollTo(100);
        expect(hook.current.hidden).toBe(true);

        await scrollTo(80);
        expect(hook.current.hidden).toBe(false);

        await scrollTo(200);
        expect(hook.current.hidden).toBe(true);
        await act(async () => hook.current.reveal());
        expect(hook.current.hidden).toBe(false);
        await hook.unmount();
    });

    it("useElapsedSeconds ticks from a start timestamp", async () => {
        vi.useFakeTimers();
        vi.stubGlobal("window", { setInterval, clearInterval });
        let now = 1000;
        vi.spyOn(performance, "now").mockImplementation(() => now);
        const hook = await mountHook(() => useElapsedSeconds(0));
        expect(hook.current).toBe(1);
        now = 3000;
        await act(async () => {
            vi.advanceTimersByTime(250);
        });
        expect(hook.current).toBe(3);
        await hook.unmount();
    });

    it("useMicLevel writes the meter level and respects reduced motion", async () => {
        const setProperty = vi.fn();
        const meterRef = {
            current: { style: { setProperty } } as unknown as HTMLElement,
        };
        const windowStub = Object.assign(new EventTarget(), {
            matchMedia: () => ({ matches: true }),
            setInterval,
            clearInterval,
        });
        vi.stubGlobal("window", windowStub);
        const AudioContextSpy = vi.fn();
        vi.stubGlobal("AudioContext", AudioContextSpy);
        const reduced = await mountHook(() => {
            useMicLevel({
                stream: {} as MediaStream,
                meterRef,
            });
            return null;
        });
        expect(AudioContextSpy).not.toHaveBeenCalled();
        await reduced.unmount();

        windowStub.matchMedia = () => ({ matches: false });
        class FakeAudioContext {
            createAnalyser() {
                return {
                    fftSize: 0,
                    getFloatTimeDomainData: (samples: Float32Array) =>
                        samples.fill(0.5),
                };
            }
            createMediaStreamSource() {
                return { connect: vi.fn() };
            }
            resume() {
                return Promise.resolve();
            }
            close() {
                return Promise.resolve();
            }
        }
        vi.stubGlobal("AudioContext", FakeAudioContext);
        const active = await mountHook(() => {
            useMicLevel({
                stream: {} as MediaStream,
                meterRef,
            });
            return null;
        });
        expect(setProperty).toHaveBeenCalledWith("--mic-level", "1");
        await active.unmount();
    });
});

describe("clipboard hook", () => {
    it("copies text, raises copied, calls onCopied and resets", async () => {
        vi.useFakeTimers();
        const writeText = vi.fn(async () => {});
        vi.stubGlobal("navigator", { clipboard: { writeText } });
        const onCopied = vi.fn();
        const hook = await mountHook(() =>
            useCopyToClipboard({ onCopied, copiedDurationMs: 100 }),
        );
        await act(async () => {
            await hook.current.copy("hello");
        });
        expect(writeText).toHaveBeenCalledExactlyOnceWith("hello");
        expect(hook.current.copied).toBe(true);
        expect(onCopied).toHaveBeenCalledOnce();
        await act(async () => {
            vi.advanceTimersByTime(100);
        });
        expect(hook.current.copied).toBe(false);
        await hook.unmount();
    });

    it("reports clipboard errors", async () => {
        const denied = new Error("denied");
        vi.stubGlobal("navigator", {
            clipboard: { writeText: vi.fn(async () => Promise.reject(denied)) },
        });
        const onCopyError = vi.fn();
        const hook = await mountHook(() => useCopyToClipboard({ onCopyError }));
        await act(async () => {
            await hook.current.copy("hello");
        });
        expect(onCopyError).toHaveBeenCalledExactlyOnceWith(denied);
        expect(hook.current.copied).toBe(false);
        await hook.unmount();
    });
});

describe("models and files hooks", () => {
    it("useModelOptions filters, sorts and labels models", async () => {
        const models = [
            { id: "z-model", name: "Zed", category: "image", title: "Zed" },
            { id: "a-model", name: "Alpha", category: "image" },
            { id: "video-1", name: "Clip", category: "video" },
        ] as unknown as ModelInfo[];
        const hook = await mountHook(() =>
            useModelOptions({
                models,
                category: "image",
                value: "z-model",
            }),
        );
        expect(hook.current.options.map((model) => model.id)).toEqual([
            "a-model",
            "z-model",
        ]);
        expect(hook.current.current?.id).toBe("z-model");
        expect(hook.current.label).toBe("Zed");
        expect(hook.current.accessibleLabel).toBe("Image model: Zed");
        expect(modelCategoryLabel("embedding")).toBe("Embeddings");
        await hook.unmount();
    });

    it("useFileMediaKind uses MIME type then video extension then fallback", async () => {
        const image = await mountHook(() =>
            useFileMediaKind(
                new File([], "photo.bin", { type: "image/png" }),
                "mixed",
            ),
        );
        expect(image.current).toBe("image");
        await image.unmount();

        const video = await mountHook(() =>
            useFileMediaKind(new File([], "reference.MKV"), "mixed"),
        );
        expect(video.current).toBe("video");
        await video.unmount();

        const unknown = await mountHook(() =>
            useFileMediaKind(
                new File([], "notes.txt", { type: "text/plain" }),
                "mixed",
            ),
        );
        expect(unknown.current).toBeUndefined();
        await unknown.unmount();
    });

    it("useFileField accepts, rejects and resets the file input", async () => {
        const small = new File(["x"], "small.png", { type: "image/png" });
        const large = new File([new Uint8Array(200)], "large.png", {
            type: "image/png",
        });
        const wrong = new File(["x"], "notes.txt", { type: "text/plain" });
        const onChange = vi.fn();
        const onReject = vi.fn();
        const hook = await mountHook(() =>
            useFileField({
                value: [],
                onChange,
                onReject,
                maxFiles: 2,
                maxSizeBytes: 100,
                accept: "image/*",
            }),
        );
        act(() => {
            hook.current.addFiles([small, large, wrong]);
        });
        expect(onChange).toHaveBeenCalledExactlyOnceWith([small]);
        expect(onReject.mock.calls[0]?.[0]).toMatchObject([
            { file: large, reason: "size" },
            { file: wrong, reason: "type" },
        ]);

        const input = {
            currentTarget: { files: [small], value: "C:\\fakepath\\small.png" },
        };
        act(() => hook.current.inputProps.onChange(input as never));
        expect(input.currentTarget.value).toBe("");
        expect(onChange).toHaveBeenCalledTimes(2);

        const dropEvent = {
            preventDefault: vi.fn(),
            dataTransfer: { files: [small] },
        };
        act(() => hook.current.dropProps.onDrop(dropEvent as never));
        expect(dropEvent.preventDefault).toHaveBeenCalledOnce();
        expect(onChange).toHaveBeenCalledTimes(3);
        await hook.unmount();
    });

    it("useObjectUrl creates and revokes a blob URL", async () => {
        const file = new File(["x"], "a.bin");
        const createObjectURL = vi.fn(() => "blob:test");
        const revokeObjectURL = vi.fn();
        vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });
        const hook = await mountHook(() => useObjectUrl(file));
        expect(hook.current).toBe("blob:test");
        expect(createObjectURL).toHaveBeenCalledExactlyOnceWith(file);
        await hook.unmount();
        expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith("blob:test");
    });

    it("useFileThumbnail skips unsupported files and draws previewable images", async () => {
        const text = new File(["x"], "notes.txt", { type: "text/plain" });
        const createImageBitmap = vi.fn();
        vi.stubGlobal("createImageBitmap", createImageBitmap);
        const skipped = await mountHook(() => useFileThumbnail({ file: text }));
        expect(skipped.current.canPreview).toBe(false);
        expect(createImageBitmap).not.toHaveBeenCalled();
        await skipped.unmount();

        const image = new File(["x"], "photo.png", { type: "image/png" });
        const close = vi.fn();
        createImageBitmap.mockResolvedValue({ width: 160, height: 80, close });
        const context = { clearRect: vi.fn(), drawImage: vi.fn() };
        const canvas = { width: 0, height: 0, getContext: () => context };
        let latest!: ReturnType<typeof useFileThumbnail>;
        function Harness() {
            latest = useFileThumbnail({ file: image, size: 80 });
            return <canvas ref={latest.canvasRef} />;
        }
        let renderer!: ReactTestRenderer;
        await act(async () => {
            renderer = create(<Harness />, {
                createNodeMock: () => canvas,
            });
        });
        await act(async () => {
            await Promise.resolve();
        });
        expect(latest.canPreview).toBe(true);
        expect(canvas.width).toBe(80);
        expect(context.drawImage).toHaveBeenCalled();
        expect(close).toHaveBeenCalled();
        await act(async () => renderer.unmount());
    });
});

describe("media playback and recording hooks", () => {
    it("useMediaPlayback controls play state and reports duration", async () => {
        vi.stubGlobal("window", {
            setTimeout: vi.fn(() => 1),
            clearTimeout: vi.fn(),
        });
        const play = vi.fn(async () => {});
        const pause = vi.fn();
        const onDuration = vi.fn();
        const element = {
            paused: true,
            play,
            pause,
            currentTime: 0,
            readyState: 4,
            ended: false,
            closest: () => null,
            ownerDocument: { querySelectorAll: () => [] },
        } as unknown as HTMLMediaElement;
        const hook = await mountHook(() => {
            const value = useMediaPlayback({
                src: "blob:audio",
                onDuration,
            });
            value.mediaRef.current = element;
            return value;
        });
        await act(async () => hook.current.togglePlay());
        expect(play).toHaveBeenCalledOnce();

        await act(async () => {
            hook.current.mediaProps.onPlay({
                currentTarget: element,
            } as never);
        });
        expect(hook.current.playing).toBe(true);
        await act(async () => {
            hook.current.mediaProps.onDurationChange({
                currentTarget: { duration: 12 },
            } as never);
        });
        expect(hook.current.duration).toBe(12);
        expect(onDuration).toHaveBeenLastCalledWith(12);

        element.currentTime = 4;
        await act(async () => {
            hook.current.mediaProps.onPause({
                currentTarget: element,
            } as never);
        });
        expect(hook.current.playing).toBe(false);
        expect(element.currentTime).toBe(0);

        await act(async () => hook.current.mediaProps.onError());
        expect(hook.current.error).toBe(true);
        expect(onDuration).toHaveBeenLastCalledWith(null);
        await hook.unmount();
    });

    it("useVideoPlayback toggles, seeks, tracks duration and fullscreen", async () => {
        const play = vi.fn(async () => {});
        const pause = vi.fn();
        const requestFullscreen = vi.fn(async () => {});
        const exitFullscreen = vi.fn(async () => {});
        const clip = {
            paused: true,
            play,
            pause,
            currentTime: 0,
            parentElement: { requestFullscreen },
        } as unknown as HTMLVideoElement;
        const documentStub = {
            fullscreenElement: null as unknown,
            fullscreenEnabled: true,
            exitFullscreen,
        };
        vi.stubGlobal("document", documentStub);
        const hook = await mountHook(() => {
            const value = useVideoPlayback({ src: "blob:clip" });
            value.videoRef.current = clip;
            return value;
        });
        await act(async () => hook.current.toggle());
        expect(play).toHaveBeenCalledOnce();

        await act(async () =>
            hook.current.videoProps.onDurationChange({
                currentTarget: { duration: 9 },
            } as never),
        );
        expect(hook.current.duration).toBe(9);
        await act(async () => hook.current.seek(5));
        expect(clip.currentTime).toBe(5);
        expect(hook.current.position).toBe(5);

        await act(async () => hook.current.toggleFullscreen());
        expect(requestFullscreen).toHaveBeenCalledOnce();
        documentStub.fullscreenElement = {};
        await act(async () => hook.current.toggleFullscreen());
        expect(exitFullscreen).toHaveBeenCalledOnce();
        await hook.unmount();
    });

    it("useMediaRecorder records a video file and reports busy changes", async () => {
        const track = { stop: vi.fn() };
        const stream = { getTracks: () => [track] } as unknown as MediaStream;
        vi.stubGlobal("navigator", {
            mediaDevices: { getUserMedia: vi.fn(async () => stream) },
        });
        vi.stubGlobal("window", Object.assign(new EventTarget(), {}));
        let last!: {
            state: string;
            mimeType: string;
            stream: MediaStream;
            ondataavailable?: (event: { data: Blob }) => void;
            onstop?: () => void;
            onerror?: () => void;
            start: (timeslice: number) => void;
            stop: () => void;
        };
        class FakeMediaRecorder {
            static isTypeSupported = (type: string) => type === "video/webm";
            state = "inactive";
            mimeType = "video/webm";
            stream: MediaStream;
            ondataavailable?: (event: { data: Blob }) => void;
            onstop?: () => void;
            onerror?: () => void;
            constructor(mediaStream: MediaStream) {
                this.stream = mediaStream;
                last = this as never;
            }
            start() {
                this.state = "recording";
            }
            stop() {
                if (this.state === "inactive") return;
                this.state = "inactive";
                this.onstop?.();
            }
        }
        vi.stubGlobal("MediaRecorder", FakeMediaRecorder);
        const onRecord = vi.fn();
        const onBusyChange = vi.fn();
        const hook = await mountHook(() =>
            useMediaRecorder({
                video: true,
                maxBytes: 1024,
                onRecord,
                onBusyChange,
            }),
        );
        expect(hook.current.available).toBe(true);
        await act(async () => hook.current.start());
        expect(hook.current.status).toBe("recording");
        expect(onBusyChange).toHaveBeenLastCalledWith(true);

        await act(async () => {
            last.ondataavailable?.({
                data: new Blob(["video-bytes"], { type: "video/webm" }),
            });
            hook.current.stop();
            await Promise.resolve();
        });
        expect(onRecord).toHaveBeenCalledOnce();
        expect(onRecord.mock.calls[0]?.[0]).toBeInstanceOf(File);
        expect(onRecord.mock.calls[0]?.[0].name).toMatch(/\.webm$/);
        expect(track.stop).toHaveBeenCalled();
        expect(hook.current.status).toBe("idle");
        expect(onBusyChange).toHaveBeenLastCalledWith(false);
        await hook.unmount();
    });
});
