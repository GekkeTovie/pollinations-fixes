import { useState } from "react";

export type UseRecordingStateValue = {
    recordingAudio: boolean;
    setRecordingAudio: (busy: boolean) => void;
    recordingVideo: boolean;
    setRecordingVideo: (busy: boolean) => void;
    recording: boolean;
};

/** Tracks the audio and video recorder busy flags for the Playground. */
export function useRecordingState(): UseRecordingStateValue {
    const [recordingAudio, setRecordingAudio] = useState(false);
    const [recordingVideo, setRecordingVideo] = useState(false);
    return {
        recordingAudio,
        setRecordingAudio,
        recordingVideo,
        setRecordingVideo,
        recording: recordingAudio || recordingVideo,
    };
}
