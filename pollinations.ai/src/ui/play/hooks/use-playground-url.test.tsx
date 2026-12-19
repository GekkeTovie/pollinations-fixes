import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PlaySearch } from "../../../routes/-play-search";
import {
    usePlaygroundUrlParams,
    usePlaygroundUrlSync,
} from "./use-playground-url";

const router = vi.hoisted(() => ({
    search: {} as Record<string, unknown>,
    navigate: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
    useSearch: () => router.search,
    useNavigate: () => router.navigate,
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
    router.search = {};
    router.navigate.mockClear();
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("Playground URL hooks", () => {
    it("reads URL parameters, edits them and clears empty keys on sync", async () => {
        router.search = { model: "flux", prompt: "a cat" };
        const hook = await mountHook(() => usePlaygroundUrlParams());
        expect(hook.current.params).toMatchObject({
            model: "flux",
            prompt: "a cat",
        });

        await act(async () => hook.current.setParam("prompt", "a dog"));
        expect(hook.current.params.prompt).toBe("a dog");

        await act(async () =>
            hook.current.syncUrl({
                task: "image",
                model: "flux",
                prompt: "a dog",
            }),
        );
        expect(router.navigate).toHaveBeenCalledOnce();
        const navigation = router.navigate.mock.calls[0]?.[0];
        expect(navigation).toMatchObject({
            replace: true,
            resetScroll: false,
        });
        const nextSearch = navigation.search({ keep: "me" });
        expect(nextSearch).toMatchObject({
            keep: "me",
            task: "image",
            model: "flux",
            prompt: "a dog",
        });
        expect(nextSearch.width).toBeUndefined();
        await hook.unmount();
    });

    it("keeps Decision text keys even when the value is empty", async () => {
        const hook = await mountHook(() => usePlaygroundUrlParams());
        await act(async () =>
            hook.current.syncUrl({
                task: "decide",
                prompt: "",
                question: "",
                model: "decision-model",
            }),
        );
        const nextSearch = router.navigate.mock.calls[0]?.[0].search({});
        expect(nextSearch).toMatchObject({
            task: "decide",
            prompt: "",
            question: "",
            model: "decision-model",
        });
        expect(nextSearch.width).toBeUndefined();
        await hook.unmount();
    });

    it("restores the last inputs when the URL has no Play keys", async () => {
        router.search = { model: "first", prompt: "remember me" };
        const first = await mountHook(() => usePlaygroundUrlParams());
        await first.unmount();

        const values: PlaySearch = {
            tab: "image",
            task: "image",
            model: "first",
            prompt: "remember me",
        };
        function SyncHarness() {
            const params = usePlaygroundUrlParams();
            usePlaygroundUrlSync(values, params.syncUrl);
            return null;
        }
        let renderer!: ReactTestRenderer;
        await act(async () => {
            renderer = create(<SyncHarness />);
        });
        expect(router.navigate).toHaveBeenCalled();
        const lastCall =
            router.navigate.mock.calls[router.navigate.mock.calls.length - 1];
        expect(lastCall?.[0].search({})).toMatchObject(values);
        await act(async () => renderer.unmount());

        router.search = {};
        router.navigate.mockClear();
        const restored = await mountHook(() => usePlaygroundUrlParams());
        expect(restored.current.params).toMatchObject(values);
        await restored.unmount();
    });
});
