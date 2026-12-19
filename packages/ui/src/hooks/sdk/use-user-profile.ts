import { useAccountProfile, useAuthState } from "@pollinations/sdk/react";

export type UserProfileData = NonNullable<
    ReturnType<typeof useAccountProfile>["data"]
>;

export type UseUserProfileValue = {
    isLoggedIn: boolean;
    profile: UserProfileData | null;
    /** Display name, falling back to the GitHub username. */
    displayName: string | null;
    avatarUrl: string | null;
    initials: string | null;
};

function initialsFor(name: string): string | null {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return null;
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase() || null;
    const first = parts[0][0] ?? "";
    const last = parts[parts.length - 1][0] ?? "";
    return (first + last).toUpperCase() || null;
}

/** The signed-in account's profile as display name, avatar URL and initials. */
export function useUserProfile(): UseUserProfileValue {
    const { isLoggedIn } = useAuthState();
    const { data: profile } = useAccountProfile({ enabled: isLoggedIn });
    if (!isLoggedIn || !profile) {
        return {
            isLoggedIn,
            profile: null,
            displayName: null,
            avatarUrl: null,
            initials: null,
        };
    }
    return {
        isLoggedIn,
        profile,
        displayName: profile.name || profile.githubUsername || null,
        avatarUrl: profile.image ?? null,
        initials: profile.name ? initialsFor(profile.name) : null,
    };
}
