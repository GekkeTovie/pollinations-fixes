import {
    type RefObject,
    type SyntheticEvent,
    useEffect,
    useRef,
    useState,
} from "react";

export type UseMediaPlaybackOptions = {
    src: string;
    disabled?: boolean;
    onDuration?: (seconds: number | null) => void;
};

export type MediaPlaybackHandlers = {
    onLoadStart: () => void;
    onLoadedMetadata: (event: SyntheticEvent<HTMLMediaElement>) => void;
    onDurationChange: (event: SyntheticEvent<HTMLMediaElement>) => void;
    onTimeUpdate: (event: SyntheticEvent<HTMLMediaElement>) => void;
    onPlay: (event: SyntheticEvent<HTMLMediaElement>) => void;
    onPause: (event: SyntheticEvent<HTMLMediaElement>) => void;
    onEnded: () => void;
    onError: () => void;
};

export type UseMediaPlaybackValue = {
    mediaRef: RefObject<HTMLMediaElement | null>;
    playing: boolean;
    position: number;
    duration: number;
    error: boolean;
    togglePlay: () => void;
    mediaProps: MediaPlaybackHandlers;
};

/** Play/pause and position state for one audio or video preview element. */
export function useMediaPlayback({
    src,
    disabled = false,
    onDuration,
}: UseMediaPlaybackOptions): UseMediaPlaybackValue {
    const mediaRef = useRef<HTMLMediaElement | null>(null);
    const [playing, setPlaying] = useState(false);
    const [position, setPosition] = useState(0);
    const [duration, setDuration] = useState(0);
    const [error, setError] = useState(false);

    useEffect(() => {
        if (disabled) mediaRef.current?.pause();
    }, [disabled]);

    useEffect(() => {
        if (!src || !onDuration) return;
        // Some mobile browsers defer metadata until the first user gesture.
        const timer = window.setTimeout(() => {
            if (mediaRef.current && mediaRef.current.readyState < 1)
                onDuration(null);
        }, 5000);
        return () => window.clearTimeout(timer);
    }, [src, onDuration]);

    function updateDuration(event: SyntheticEvent<HTMLMediaElement>) {
        const seconds = event.currentTarget.duration;
        const known = Number.isFinite(seconds) ? seconds : null;
        setDuration(known ?? 0);
        onDuration?.(known);
    }

    function togglePlay() {
        const element = mediaRef.current;
        if (!element) return;
        if (element.paused) {
            void element.play().catch((cause: unknown) => {
                if (
                    !(
                        cause instanceof DOMException &&
                        cause.name === "AbortError"
                    )
                )
                    setError(true);
            });
        } else {
            element.pause();
        }
    }

    return {
        mediaRef,
        playing,
        position,
        duration,
        error,
        togglePlay,
        mediaProps: {
            onLoadStart: () => {
                setPlaying(false);
                setPosition(0);
                setDuration(0);
                setError(false);
            },
            onLoadedMetadata: updateDuration,
            onDurationChange: updateDuration,
            onTimeUpdate: (event) =>
                setPosition(event.currentTarget.currentTime),
            onPlay: (event) => {
                setPlaying(true);
                const current = event.currentTarget;
                if (current.closest(".polli-upload-tile")) {
                    for (const other of current.ownerDocument.querySelectorAll<HTMLMediaElement>(
                        ".polli-upload-tile :is(audio, video)",
                    )) {
                        if (other !== current && !other.paused) other.pause();
                    }
                }
            },
            onPause: (event) => {
                setPlaying(false);
                if (!event.currentTarget.ended)
                    event.currentTarget.currentTime = 0;
            },
            onEnded: () => setPlaying(false),
            onError: () => {
                setError(true);
                onDuration?.(null);
            },
        },
    };
}
