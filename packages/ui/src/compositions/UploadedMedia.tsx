import { type ReactNode, useCallback } from "react";
import { useFileField } from "../hooks/use-file-field.ts";
import { useFileMediaKind } from "../hooks/use-file-media-kind.ts";
import { useFileThumbnail } from "../hooks/use-file-thumbnail.ts";
import { useObjectUrl } from "../hooks/use-object-url.ts";
import { mediaTileTint, type TileModality } from "../lib/media-action-tile.ts";
import type { PartitionOptions, RejectedFile } from "../lib/partition-files.ts";
import { IconButton } from "../primitives/IconButton.tsx";
import { ImageIcon, XIcon } from "../primitives/icons/index.tsx";
import { MediaPlayer } from "./MediaPlayer.tsx";

function MediaRemoveButton({
    file,
    kind,
    onRemove,
}: {
    file: File;
    kind?: string;
    onRemove?: () => void;
}) {
    if (!onRemove) return null;
    return (
        <IconButton
            variant="ghost"
            aria-label={`Remove ${file.name}`}
            aria-description={kind}
            className="polli-upload-remove polli:absolute polli:top-1 polli:right-1 polli:z-10 polli:size-7 polli:rounded-full polli:bg-[rgb(0_0_0/0.65)] polli:text-[#fff] polli:hover:bg-[rgb(0_0_0/0.85)] polli:hover:text-[#fff]"
            onClick={onRemove}
        >
            <XIcon className="polli:size-3.5" />
        </IconButton>
    );
}

function UploadedClipPlayer({
    file,
    video,
    disabled,
    onDuration,
}: {
    file: File;
    disabled: boolean;
    video: boolean;
    onDuration?: (seconds: number | null) => void;
}) {
    const url = useObjectUrl(file);
    return (
        <MediaPlayer
            src={url}
            label={file.name}
            video={video}
            tileModality={video ? "video" : "audio"}
            disabled={disabled || !url}
            onDuration={onDuration}
        />
    );
}

const PREVIEW_SIZE = 80;

function PreviewPlaceholder({ icon }: { icon: ReactNode }) {
    return (
        <div className="polli:flex polli:size-full polli:items-center polli:justify-center polli:text-[color:var(--polli-media-icon,var(--polli-color-text-soft))]">
            {icon}
        </div>
    );
}

function FilePreview({
    file,
    placeholderIcon,
}: {
    file: File;
    placeholderIcon: ReactNode;
}) {
    const { canvasRef, canPreview } = useFileThumbnail({
        file,
        size: PREVIEW_SIZE,
    });

    if (!canPreview) {
        return <PreviewPlaceholder icon={placeholderIcon} />;
    }

    return (
        <canvas
            ref={canvasRef}
            role="img"
            aria-label={file.name}
            className="polli:block polli:size-full"
            width={PREVIEW_SIZE}
            height={PREVIEW_SIZE}
        />
    );
}

export function UploadedFileTile({
    file,
    modality,
    disabled = false,
    onRemove,
    onClipDuration,
    previewIcon,
    drop,
}: {
    file: File;
    modality?: TileModality;
    disabled?: boolean;
    onRemove: () => void;
    onClipDuration?: (file: File, seconds: number | null) => void;
    previewIcon?: ReactNode;
    /** Keep a separately rendered preview a drop target for its original input. */
    drop?: PartitionOptions & {
        value: File[];
        onChange: (files: File[]) => void;
        onReject?: (files: RejectedFile[]) => void;
    };
}) {
    const kind = useFileMediaKind(file, modality);
    const reportDuration = useCallback(
        (seconds: number | null) => onClipDuration?.(file, seconds),
        [file, onClipDuration],
    );
    const fileField = useFileField({
        value: drop?.value ?? [],
        onChange: drop?.onChange ?? (() => {}),
        onReject: drop?.onReject,
        maxFiles: drop?.maxFiles ?? Number.MAX_SAFE_INTEGER,
        maxSizeBytes: drop?.maxSizeBytes ?? Number.MAX_SAFE_INTEGER,
        accept: drop?.accept,
        disabled: !drop || disabled,
        canAdd: true,
    });
    return (
        <fieldset
            aria-label={file.name}
            title={file.name}
            onDragOver={drop ? fileField.dropProps.onDragOver : undefined}
            onDrop={drop ? fileField.dropProps.onDrop : undefined}
            className="polli-upload-tile polli:relative polli:m-0 polli:w-20 polli:min-w-0 polli:shrink-0 polli:border-0 polli:p-0"
        >
            {kind === "video" || kind === "audio" ? (
                <UploadedClipPlayer
                    file={file}
                    video={kind === "video"}
                    disabled={disabled}
                    onDuration={onClipDuration && reportDuration}
                />
            ) : (
                <div
                    className="polli:relative polli:box-border polli:size-20 polli:overflow-hidden polli:rounded-xl polli:border-2 polli:border-theme-border polli:bg-theme-bg-pale"
                    {...mediaTileTint(kind)}
                >
                    <FilePreview
                        file={file}
                        placeholderIcon={
                            previewIcon ?? (
                                <ImageIcon className="polli:size-5" />
                            )
                        }
                    />
                </div>
            )}
            <span className="polli:sr-only">{file.name}</span>
            <MediaRemoveButton
                file={file}
                kind={kind}
                onRemove={disabled ? undefined : onRemove}
            />
        </fieldset>
    );
}
