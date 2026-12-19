import { useCallback, useEffect, useRef, useState } from "react";

export type CopyValue = string | (() => string | Promise<string>);

export type UseCopyToClipboardOptions = {
    /** How long the copied flag stays true. Defaults to 1500 ms. */
    copiedDurationMs?: number;
    onCopied?: () => void;
    onCopyError?: (error: unknown) => void;
};

export type UseCopyToClipboardValue = {
    copied: boolean;
    copy: (value: CopyValue) => Promise<void>;
};

/** Clipboard write with a short copied flag and Safari-safe async support. */
export function useCopyToClipboard({
    copiedDurationMs = 1500,
    onCopied,
    onCopyError,
}: UseCopyToClipboardOptions = {}): UseCopyToClipboardValue {
    const [copied, setCopied] = useState(false);
    const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const onCopiedRef = useRef(onCopied);
    const onCopyErrorRef = useRef(onCopyError);

    useEffect(() => {
        onCopiedRef.current = onCopied;
        onCopyErrorRef.current = onCopyError;
    }, [onCopied, onCopyError]);

    useEffect(
        () => () => {
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
        },
        [],
    );

    const copy = useCallback(
        async (value: CopyValue) => {
            try {
                const text = typeof value === "function" ? value() : value;
                const clipboard = navigator.clipboard;
                if (typeof text === "string") {
                    await clipboard.writeText(text);
                } else if (
                    typeof ClipboardItem === "function" &&
                    typeof clipboard.write === "function"
                ) {
                    // Begin the write within the click. Waiting for a network
                    // response first can lose the user gesture on Safari.
                    const blob = text.then(
                        (content) =>
                            new Blob([content], { type: "text/plain" }),
                    );
                    // Observe rejection even if constructing or writing the
                    // item throws before Promise.all can attach its handlers.
                    void blob.catch(() => {});
                    try {
                        await Promise.all([
                            blob,
                            clipboard.write([
                                new ClipboardItem({ "text/plain": blob }),
                            ]),
                        ]);
                    } catch {
                        // Some browsers expose write but reject a promised
                        // representation. Try text when the payload is
                        // available; the browser still decides whether to
                        // allow the write.
                        await clipboard.writeText(await text);
                    }
                } else {
                    await clipboard.writeText(await text);
                }
                setCopied(true);
                onCopiedRef.current?.();
                if (timeoutRef.current) clearTimeout(timeoutRef.current);
                timeoutRef.current = setTimeout(
                    () => setCopied(false),
                    copiedDurationMs,
                );
            } catch (error) {
                onCopyErrorRef.current?.(error);
            }
        },
        [copiedDurationMs],
    );

    return { copied, copy };
}
