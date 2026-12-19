import {
    type Dispatch,
    type SetStateAction,
    useCallback,
    useMemo,
    useState,
} from "react";
import type { VideoReference } from "../connect-draft";

export type ReferenceMediaKind = "image" | "video" | "audio";

export type ReferenceMediaInitial = {
    referenceImages: File[];
    videoReferences: VideoReference[];
    audioFiles: File[];
};

export type UseReferenceMediaValue = {
    referenceImages: File[];
    setReferenceImages: Dispatch<SetStateAction<File[]>>;
    referenceQueue: VideoReference[];
    setReferenceQueue: Dispatch<SetStateAction<VideoReference[]>>;
    audioFiles: File[];
    setAudioFiles: Dispatch<SetStateAction<File[]>>;
    videoReferences: Record<ReferenceMediaKind, File[]>;
    addVideoReferences: (media: ReferenceMediaKind, files: File[]) => void;
    removeReference: (item: VideoReference) => void;
    setFrameImage: (index: number, files: File[]) => void;
};

/** Reference images, queued video/audio references and audio inputs. */
export function useReferenceMedia(
    initial: ReferenceMediaInitial,
): UseReferenceMediaValue {
    const [referenceImages, setReferenceImages] = useState<File[]>(
        initial.referenceImages,
    );
    const [referenceQueue, setReferenceQueue] = useState<VideoReference[]>(
        initial.videoReferences,
    );
    const [audioFiles, setAudioFiles] = useState<File[]>(initial.audioFiles);
    const videoReferences = useMemo(() => {
        const grouped: Record<ReferenceMediaKind, File[]> = {
            image: [],
            video: [],
            audio: [],
        };
        for (const { media, file } of referenceQueue) grouped[media].push(file);
        return grouped;
    }, [referenceQueue]);
    const addVideoReferences = useCallback(
        (media: ReferenceMediaKind, files: File[]) => {
            if (!files.length) return;
            const added = files.map((file) => ({
                id: crypto.randomUUID(),
                media,
                file,
            }));
            setReferenceQueue((previous) => [...previous, ...added]);
        },
        [],
    );
    const removeReference = useCallback(
        (item: VideoReference) =>
            setReferenceQueue((previous) =>
                previous.filter((entry) => entry !== item),
            ),
        [],
    );
    const setFrameImage = useCallback((index: number, files: File[]) => {
        setReferenceImages((current) => {
            const next: Array<File | undefined> = [current[0], current[1]];
            next[index] = files[0];
            if (index === 0 && !files[0]) next[1] = undefined;
            return next.filter((file): file is File => !!file);
        });
    }, []);
    return {
        referenceImages,
        setReferenceImages,
        referenceQueue,
        setReferenceQueue,
        audioFiles,
        setAudioFiles,
        videoReferences,
        addVideoReferences,
        removeReference,
        setFrameImage,
    };
}
