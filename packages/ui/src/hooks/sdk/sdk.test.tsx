import { PollinationsError } from "@pollinations/sdk";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAppUserAccount } from "./use-app-user-account.ts";
import { useUserProfile } from "./use-user-profile.ts";

const sdk = vi.hoisted(() => ({
    auth: { isLoggedIn: true },
    profile: {
        data: {
            name: "Ada Lovelace",
            githubUsername: "ada",
            image: "https://img.example/ada.png",
        } as {
            name?: string | null;
            githubUsername?: string | null;
            image?: string | null;
        } | null,
    },
    key: {
        data: {
            id: "key-1" as string | undefined,
            pollenBudget: 5 as number | null,
            permissions: {
                account: [] as string[],
                models: ["openai"] as string[] | undefined,
            },
        } as
            | {
                  id?: string;
                  pollenBudget: number | null;
                  permissions?: {
                      account?: string[];
                      models?: string[];
                  };
              }
            | undefined,
        error: null as Error | null,
        refresh: vi.fn(),
    },
    balance: {
        data: undefined as
            | { accountBalance: { paid: number; tier: number } }
            | undefined,
        error: null as Error | null,
        refresh: vi.fn(),
    },
    actions: {
        login: vi.fn(),
        logout: vi.fn(),
        enterUrl: "https://enter.pollinations.ai",
    },
}));

vi.mock("@pollinations/sdk/react", async (importActual) => ({
    isOutageError: (
        await importActual<typeof import("@pollinations/sdk/react")>()
    ).isOutageError,
    useAuthState: () => sdk.auth,
    useAccountProfile: () => sdk.profile,
    useAccountKey: () => sdk.key,
    useAccountBalance: () => sdk.balance,
    useAuthActions: () => sdk.actions,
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
    sdk.auth.isLoggedIn = true;
    sdk.profile.data = {
        name: "Ada Lovelace",
        githubUsername: "ada",
        image: "https://img.example/ada.png",
    };
    sdk.key.data = {
        id: "key-1",
        pollenBudget: 5,
        permissions: { account: [], models: ["openai"] },
    };
    sdk.key.error = null;
    sdk.balance.data = undefined;
    sdk.balance.error = null;
    sdk.key.refresh.mockClear();
    sdk.balance.refresh.mockClear();
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("useUserProfile", () => {
    it("returns display name, avatar and initials", async () => {
        const hook = await mountHook(() => useUserProfile());
        expect(hook.current).toMatchObject({
            isLoggedIn: true,
            displayName: "Ada Lovelace",
            avatarUrl: "https://img.example/ada.png",
            initials: "AL",
        });
        await hook.unmount();
    });

    it("falls back to the GitHub username and handles sign-out", async () => {
        sdk.profile.data = {
            name: "",
            githubUsername: "ada",
            image: null,
        };
        const fallback = await mountHook(() => useUserProfile());
        expect(fallback.current.displayName).toBe("ada");
        expect(fallback.current.avatarUrl).toBeNull();
        expect(fallback.current.initials).toBeNull();
        await fallback.unmount();

        sdk.auth.isLoggedIn = false;
        const signedOut = await mountHook(() => useUserProfile());
        expect(signedOut.current).toMatchObject({
            isLoggedIn: false,
            profile: null,
            displayName: null,
            avatarUrl: null,
            initials: null,
        });
        await signedOut.unmount();
    });
});

describe("useAppUserAccount", () => {
    it("builds the key budget, dashboard, top-up and key links", async () => {
        vi.stubGlobal("window", {
            location: { href: "https://app.example/?room=abc#thread" },
        });
        const hook = await mountHook(() => useAppUserAccount());
        const redirect =
            "redirect=https%3A%2F%2Fapp.example%2F%3Froom%3Dabc%23thread";
        expect(hook.current).toMatchObject({
            isLoggedIn: true,
            displayName: "Ada Lovelace",
            avatarUrl: "https://img.example/ada.png",
            dashboardHref: "https://enter.pollinations.ai/pollen",
            topUpUrl: `https://enter.pollinations.ai/top-up?${redirect}`,
            editKeyUrl: `https://enter.pollinations.ai/edit-key?id=key-1&${redirect}`,
            pollenSource: {
                type: "budget",
                remaining: 5,
                generationEnabled: true,
            },
        });
        await hook.unmount();
    });

    it("honours a custom dashboard link and the wallet for unlimited keys", async () => {
        sdk.key.data = {
            id: undefined,
            pollenBudget: null,
            permissions: { account: ["usage"], models: ["openai"] },
        };
        sdk.balance.data = { accountBalance: { paid: 3, tier: 7 } };
        const hook = await mountHook(() =>
            useAppUserAccount({
                dashboardHref: "https://app.example/account",
            }),
        );
        expect(hook.current.dashboardHref).toBe("https://app.example/account");
        expect(hook.current.editKeyUrl).toBeUndefined();
        expect(hook.current.pollenSource).toEqual({
            type: "wallet",
            balances: { paid: 3, quest: 7 },
        });
        await hook.unmount();
    });

    it("shows Unlimited when the key cannot read the wallet", async () => {
        sdk.key.data = {
            pollenBudget: null,
            permissions: { account: [], models: ["openai"] },
        };
        const hook = await mountHook(() => useAppUserAccount());
        expect(hook.current.pollenSource).toEqual({
            type: "budget",
            remaining: null,
        });
        await hook.unmount();
    });

    it("reports an outage for key or wallet errors", async () => {
        sdk.key.data = undefined;
        sdk.key.error = new PollinationsError("Down", "UNKNOWN_ERROR", 503);
        const keyOutage = await mountHook(() => useAppUserAccount());
        expect(keyOutage.current.pollenSource).toEqual({
            type: "unavailable",
        });
        await keyOutage.unmount();

        sdk.key.data = {
            pollenBudget: null,
            permissions: { account: ["usage"], models: ["openai"] },
        };
        sdk.key.error = null;
        sdk.balance.error = new PollinationsError(
            "Offline",
            "NETWORK_ERROR",
            0,
        );
        const walletOutage = await mountHook(() => useAppUserAccount());
        expect(walletOutage.current.pollenSource).toEqual({
            type: "unavailable",
        });
        await walletOutage.unmount();
    });

    it("refreshes key and balance only when the tab becomes visible", async () => {
        let listener: (() => void) | undefined;
        const documentStub = {
            visibilityState: "hidden",
            addEventListener: (type: string, callback: () => void) => {
                if (type === "visibilitychange") listener = callback;
            },
            removeEventListener: vi.fn(),
        };
        vi.stubGlobal("document", documentStub);
        const hook = await mountHook(() => useAppUserAccount());
        expect(listener).toBeTypeOf("function");

        listener?.();
        expect(sdk.key.refresh).not.toHaveBeenCalled();
        documentStub.visibilityState = "visible";
        listener?.();
        expect(sdk.key.refresh).toHaveBeenCalledOnce();
        expect(sdk.balance.refresh).toHaveBeenCalledOnce();
        await hook.unmount();
    });
});
