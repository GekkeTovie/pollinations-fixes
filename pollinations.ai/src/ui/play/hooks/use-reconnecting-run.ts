import { useCallback, useEffect, useRef } from "react";

const RECONNECT_ATTEMPTS = 3;

// A dropped connection rejects fetch with a TypeError: "Failed to fetch" in
// Chrome, "Load failed" in Safari, "NetworkError…" in Firefox. Gen's own
// 4xx/5xx answers arrive as PollinationsError and are never resent.
export const connectionDropped = (error: unknown) =>
    error instanceof TypeError &&
    /failed to fetch|load failed|network ?error/i.test(error.message);

// A phone that locks its screen suspends the page and drops the request, so
// reconnect once the visitor is back rather than while the network is down.
const pageVisible = () =>
    new Promise<void>((resolve) => {
        const check = () => {
            if (document.visibilityState !== "visible") return;
            document.removeEventListener("visibilitychange", check);
            resolve();
        };
        document.addEventListener("visibilitychange", check);
        check();
    });

export function generationErrorMessage(
    error: unknown,
    canReuseSeed: boolean,
): string {
    if (connectionDropped(error))
        return canReuseSeed
            ? "The connection dropped. Generate again without changing the model, prompt, or settings to reuse the same seed."
            : "The connection dropped before Play received a result. Check your connection before trying again.";
    if (error instanceof Error) return error.message;
    return "Something went wrong. Please try again.";
}

export type ReconnectingSend = <T>(request: () => Promise<T>) => Promise<T>;

export type UseReconnectingRunOptions = {
    attempts?: number;
    /** Delay before each retry, in milliseconds. Defaults to attempt * 2000. */
    delayMs?: (attempt: number) => number;
    onRetry?: (nextAttempt: number, attempts: number) => void;
};

/**
 * Sends a request again after a dropped connection. Service answers such as
 * 4xx/5xx are never resent; only network failures and TypeErrors are.
 */
export function useReconnectingRun({
    attempts = RECONNECT_ATTEMPTS,
    delayMs = (attempt) => attempt * 2000,
    onRetry,
}: UseReconnectingRunOptions = {}): ReconnectingSend {
    const onRetryRef = useRef(onRetry);
    const delayRef = useRef(delayMs);
    useEffect(() => {
        onRetryRef.current = onRetry;
        delayRef.current = delayMs;
    }, [onRetry, delayMs]);

    const reconnect = useCallback(
        async <T>(request: () => Promise<T>): Promise<T> => {
            for (let attempt = 1; ; attempt++) {
                try {
                    return await request();
                } catch (error) {
                    if (!connectionDropped(error) || attempt === attempts)
                        throw error;
                    onRetryRef.current?.(attempt + 1, attempts);
                    await new Promise((resolve) =>
                        setTimeout(resolve, delayRef.current(attempt)),
                    );
                    await pageVisible();
                }
            }
        },
        [attempts],
    );
    return reconnect;
}
