import { type RefObject, useEffect } from "react";

export type UseMicLevelOptions<T extends HTMLElement> = {
    stream: MediaStream | null;
    /** Turn the meter on. Video recordings show a preview instead. */
    enabled?: boolean;
    meterRef: RefObject<T | null>;
};

/**
 * Samples the live microphone and writes `--mic-level` (0..1) on the meter
 * element. Leaves the meter alone when reduced motion is on or audio analysis
 * is unavailable.
 */
export function useMicLevel<T extends HTMLElement>({
    stream,
    enabled = true,
    meterRef,
}: UseMicLevelOptions<T>): void {
    useEffect(() => {
        if (
            !stream ||
            !enabled ||
            window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
            typeof AudioContext === "undefined"
        )
            return;
        let context: AudioContext | undefined;
        let sample: (() => void) | undefined;
        try {
            context = new AudioContext();
            const analyser = context.createAnalyser();
            analyser.fftSize = 512;
            context.createMediaStreamSource(stream).connect(analyser);
            void context.resume().catch(() => {});
            const samples = new Float32Array(analyser.fftSize);
            sample = () => {
                analyser.getFloatTimeDomainData(samples);
                let sum = 0;
                for (const value of samples) sum += value * value;
                const rms = Math.sqrt(sum / samples.length);
                meterRef.current?.style.setProperty(
                    "--mic-level",
                    String(Math.min(1, rms * 8)),
                );
            };
            sample();
        } catch {
            // The clock and capture also work without a live meter.
        }
        const timer = window.setInterval(() => sample?.(), 100);
        return () => {
            window.clearInterval(timer);
            if (context) void context.close().catch(() => {});
        };
    }, [stream, enabled, meterRef]);
}
