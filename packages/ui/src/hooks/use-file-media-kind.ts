import type { TileModality } from "../lib/media-action-tile.ts";

export type FileMediaKind = Exclude<TileModality, "mixed">;

const VIDEO_EXTENSIONS = /\.(mp4|mov|webm|mkv)$/i;

/** Image, video or audio from the MIME type, with a video extension fallback. */
export function useFileMediaKind(
    file: File,
    fallback?: TileModality,
): FileMediaKind | undefined {
    const type = file.type.split("/")[0];
    if (type === "image" || type === "video" || type === "audio") return type;
    if (VIDEO_EXTENSIONS.test(file.name)) return "video";
    return fallback === "mixed" ? undefined : fallback;
}
