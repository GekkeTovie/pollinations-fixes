import { type RefObject, useEffect, useRef, useState } from "react";

const PREVIEWABLE_IMAGE_TYPES = new Set([
    "image/gif",
    "image/jpeg",
    "image/png",
    "image/webp",
]);

const DEFAULT_PREVIEW_SIZE = 80;

export type UseFileThumbnailOptions = {
    file: File;
    /** Square canvas size in pixels. Defaults to 80. */
    size?: number;
};

export type UseFileThumbnailValue = {
    canvasRef: RefObject<HTMLCanvasElement | null>;
    canPreview: boolean;
};

/** Draws a centered, cover-cropped square thumbnail of a local image file. */
export function useFileThumbnail({
    file,
    size = DEFAULT_PREVIEW_SIZE,
}: UseFileThumbnailOptions): UseFileThumbnailValue {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [canPreview, setCanPreview] = useState(() =>
        PREVIEWABLE_IMAGE_TYPES.has(file.type),
    );

    useEffect(() => {
        if (!PREVIEWABLE_IMAGE_TYPES.has(file.type)) {
            setCanPreview(false);
            return;
        }

        let cancelled = false;
        setCanPreview(true);

        async function drawPreview() {
            try {
                const bitmap = await createImageBitmap(file);
                if (cancelled) {
                    bitmap.close();
                    return;
                }

                const canvas = canvasRef.current;
                const context = canvas?.getContext("2d");
                if (!canvas || !context) {
                    bitmap.close();
                    setCanPreview(false);
                    return;
                }

                canvas.width = size;
                canvas.height = size;

                const scale = Math.max(
                    size / bitmap.width,
                    size / bitmap.height,
                );
                const width = bitmap.width * scale;
                const height = bitmap.height * scale;
                const x = (size - width) / 2;
                const y = (size - height) / 2;

                context.clearRect(0, 0, size, size);
                context.drawImage(bitmap, x, y, width, height);
                bitmap.close();
            } catch {
                if (!cancelled) setCanPreview(false);
            }
        }

        void drawPreview();

        return () => {
            cancelled = true;
        };
    }, [file, size]);

    return { canvasRef, canPreview };
}
