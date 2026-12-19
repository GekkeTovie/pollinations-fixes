import { type RefObject, useCallback, useEffect, useState } from "react";

export type UseHideOnScrollOptions = {
    /** Turn the listener on. When false the header stays visible. */
    enabled?: boolean;
    /** Element to watch; defaults to the window. */
    targetRef?: RefObject<HTMLElement | null>;
    /** Scroll positions below this keep the header visible. */
    topThreshold?: number;
    /** Minimum movement before the hidden state changes. */
    deltaThreshold?: number;
};

export type UseHideOnScrollValue = {
    hidden: boolean;
    reveal: () => void;
};

function scrollTopFor(target: HTMLElement | Window) {
    return target === window
        ? window.scrollY
        : (target as HTMLElement).scrollTop;
}

/** Hides a sticky header while scrolling down and reveals it on scroll up. */
export function useHideOnScroll({
    enabled = true,
    targetRef,
    topThreshold = 16,
    deltaThreshold = 8,
}: UseHideOnScrollOptions = {}): UseHideOnScrollValue {
    const [hidden, setHidden] = useState(false);
    const reveal = useCallback(() => setHidden(false), []);

    useEffect(() => {
        if (!enabled || typeof window === "undefined") {
            setHidden(false);
            return;
        }

        const target = targetRef?.current ?? window;
        let lastScrollTop = scrollTopFor(target);
        let frameId = 0;

        const handleScroll = () => {
            if (frameId) return;

            frameId = window.requestAnimationFrame(() => {
                frameId = 0;
                const nextScrollTop = scrollTopFor(target);
                const delta = nextScrollTop - lastScrollTop;

                if (nextScrollTop < topThreshold) {
                    setHidden(false);
                } else if (delta > deltaThreshold) {
                    setHidden(true);
                } else if (delta < -deltaThreshold) {
                    setHidden(false);
                }

                lastScrollTop = nextScrollTop;
            });
        };

        target.addEventListener("scroll", handleScroll, { passive: true });

        return () => {
            if (frameId) window.cancelAnimationFrame(frameId);
            target.removeEventListener("scroll", handleScroll);
        };
    }, [enabled, targetRef, topThreshold, deltaThreshold]);

    return { hidden, reveal };
}
