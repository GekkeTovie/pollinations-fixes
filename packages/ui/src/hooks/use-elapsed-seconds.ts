import { useEffect, useState } from "react";

/** Whole seconds since a timestamp, or 0 while no timer is running. */
export function useElapsedSeconds(startedAt: number | null): number {
    const [seconds, setSeconds] = useState(() =>
        startedAt === null
            ? 0
            : Math.floor((performance.now() - startedAt) / 1000),
    );

    useEffect(() => {
        if (startedAt === null) {
            setSeconds(0);
            return;
        }
        const tick = () =>
            setSeconds(Math.floor((performance.now() - startedAt) / 1000));
        tick();
        const timer = window.setInterval(tick, 250);
        return () => window.clearInterval(timer);
    }, [startedAt]);

    return seconds;
}
