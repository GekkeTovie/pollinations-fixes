import {
    type RefObject,
    type SyntheticEvent,
    useEffect,
    useRef,
    useState,
} from "react";

export type UseVideoPlaybackOptions = {
    src: string;
};

export type UseVideoPlaybackValue = {
    videoRef: RefObject<HTMLVideoElement | null>;
    playing: boolean;
    position: number;
    duration: number;
    toggle: () => void;
    seek: (seconds: number) => void;
    toggleFullscreen: () => void;
    videoProps: {
        onPlay: () => void;
        onPause: () => void;
        onTimeUpdate: (event: SyntheticEvent<HTMLVideoElement>) => void;
        onDurationChange: (event: SyntheticEvent<HTMLVideoElement>) => void;
    };
};

/** Playback, seeking and fullscreen controls for a video element. */
export function useVideoPlayback({
    src,
}: UseVideoPlaybackOptions): UseVideoPlaybackValue {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [playing, setPlaying] = useState(false);
    const [position, setPosition] = useState(0);
    const [duration, setDuration] = useState(0);

    useEffect(() => {
        setPlaying(false);
        setPosition(0);
        setDuration(0);
    }, [src]);

    function toggle() {
        const clip = videoRef.current;
        if (!clip) return;
        if (clip.paused) void clip.play().catch(() => {});
        else clip.pause();
    }

    function seek(seconds: number) {
        setPosition(seconds);
        if (videoRef.current) videoRef.current.currentTime = seconds;
    }

    function toggleFullscreen() {
        const clip = videoRef.current;
        if (!clip) return;
        if (document.fullscreenElement) void document.exitFullscreen();
        else if (document.fullscreenEnabled)
            void clip.parentElement?.requestFullscreen();
        else if (
            "webkitEnterFullscreen" in clip &&
            typeof clip.webkitEnterFullscreen === "function"
        )
            clip.webkitEnterFullscreen();
    }

    return {
        videoRef,
        playing,
        position,
        duration,
        toggle,
        seek,
        toggleFullscreen,
        videoProps: {
            onPlay: () => setPlaying(true),
            onPause: () => setPlaying(false),
            onTimeUpdate: (event) =>
                setPosition(event.currentTarget.currentTime),
            onDurationChange: (event) => {
                const seconds = event.currentTarget.duration;
                setDuration(Number.isFinite(seconds) ? seconds : 0);
            },
        },
    };
}
