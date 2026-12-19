import {
    isOutageError,
    useAccountBalance,
    useAccountKey,
    useAuthActions,
    useAuthState,
} from "@pollinations/sdk/react";
import { useEffect } from "react";
import { useUserProfile } from "./use-user-profile.ts";

export type AppUserPollenSource =
    | {
          type: "wallet";
          /** Undefined while the balance is unavailable. */
          balances?: { paid: number; quest: number };
      }
    | {
          type: "budget";
          /** The app's remaining budget, never the owner's wallet total. `null` = unlimited. */
          remaining?: number | null;
          generationEnabled?: boolean;
      }
    | { type: "unavailable" };

export type UseAppUserAccountOptions = {
    /** Caller-owned dashboard destination for the linked avatar. */
    dashboardHref?: string;
    /** Refresh key and balance when the tab becomes visible. Defaults to true. */
    refreshOnVisible?: boolean;
};

export type UseAppUserAccountValue = {
    isLoggedIn: boolean;
    displayName: string | null;
    avatarUrl: string | null;
    dashboardHref: string;
    topUpUrl: string;
    editKeyUrl?: string;
    pollenSource?: AppUserPollenSource;
    login: () => void;
    logout: () => void;
};

function accountLinks(enterUrl: string, dashboardHref?: string) {
    const returnUrl =
        typeof window === "undefined" ? undefined : window.location.href;
    const topUpUrl = new URL("/top-up", enterUrl);
    if (returnUrl) topUpUrl.searchParams.set("redirect", returnUrl);
    return {
        dashboardHref: dashboardHref ?? new URL("/pollen", enterUrl).href,
        topUpUrl: topUpUrl.href,
        returnUrl,
    };
}

/**
 * Account menu data: profile, key budget or wallet, top-up and key links,
 * and a refresh when the tab becomes visible again.
 */
export function useAppUserAccount({
    dashboardHref: customDashboardHref,
    refreshOnVisible = true,
}: UseAppUserAccountOptions = {}): UseAppUserAccountValue {
    const { login, logout, enterUrl } = useAuthActions();
    const { isLoggedIn } = useAuthState();
    const { displayName, avatarUrl } = useUserProfile();
    const key = useAccountKey({ enabled: isLoggedIn });
    // The wallet is shown only for an unlimited key that may read it; ask only then.
    const canReadWallet =
        key.data?.pollenBudget === null &&
        (key.data.permissions?.account?.includes("usage") ?? false);
    const balance = useAccountBalance({
        enabled: isLoggedIn && canReadWallet,
    });
    const wallet = balance.data?.accountBalance;

    useEffect(() => {
        if (!isLoggedIn || !refreshOnVisible || typeof document === "undefined")
            return;
        const onVisible = () => {
            if (document.visibilityState !== "visible") return;
            void key.refresh();
            void balance.refresh();
        };
        document.addEventListener("visibilitychange", onVisible);
        return () =>
            document.removeEventListener("visibilitychange", onVisible);
    }, [isLoggedIn, refreshOnVisible, key.refresh, balance.refresh]);

    const { dashboardHref, topUpUrl, returnUrl } = accountLinks(
        enterUrl,
        customDashboardHref,
    );
    const keyId = key.data?.id;
    let editKeyUrl: string | undefined;
    if (keyId) {
        const url = new URL("/edit-key", enterUrl);
        url.searchParams.set("id", keyId);
        if (returnUrl) url.searchParams.set("redirect", returnUrl);
        editKeyUrl = url.href;
    }

    let pollenSource: AppUserPollenSource | undefined;
    if (isOutageError(key.error) || isOutageError(balance.error)) {
        pollenSource = { type: "unavailable" };
    } else if (key.data && key.data.pollenBudget !== null) {
        pollenSource = {
            type: "budget",
            remaining: key.data.pollenBudget,
            generationEnabled: key.data.permissions?.models?.length !== 0,
        };
    } else if (wallet) {
        pollenSource = {
            type: "wallet",
            balances: { paid: wallet.paid, quest: wallet.tier },
        };
    } else if (key.data && !canReadWallet) {
        pollenSource = { type: "budget", remaining: null };
    }

    return {
        isLoggedIn,
        displayName,
        avatarUrl,
        dashboardHref,
        topUpUrl,
        editKeyUrl,
        pollenSource,
        login,
        logout,
    };
}
