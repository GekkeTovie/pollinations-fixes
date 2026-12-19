import type { ChangeEvent, DragEvent } from "react";
import { partitionFiles, type RejectedFile } from "../lib/partition-files.ts";

export type UseFileFieldOptions = {
    value: File[];
    onChange: (files: File[]) => void;
    onReject?: (rejected: RejectedFile[]) => void;
    maxFiles: number;
    maxSizeBytes: number;
    accept?: string;
    /** Blocks adding and dropping files. */
    disabled?: boolean;
    /** Blocks only a drop while another action is busy. */
    dropDisabled?: boolean;
    /** Override the default `!disabled && value.length < maxFiles`. */
    canAdd?: boolean;
    /** Runs after files are partitioned, before onChange or onReject. */
    onProcessed?: () => void;
};

export type UseFileFieldValue = {
    canAdd: boolean;
    addFiles: (incoming: File[]) => void;
    inputProps: {
        onChange: (event: ChangeEvent<HTMLInputElement>) => void;
    };
    dropProps: {
        onDragOver: (event: DragEvent<HTMLElement>) => void;
        onDrop: (event: DragEvent<HTMLElement>) => void;
    };
};

/** Partitions picked or dropped files against the current selection's limits. */
export function useFileField({
    value,
    onChange,
    onReject,
    maxFiles,
    maxSizeBytes,
    accept,
    disabled = false,
    dropDisabled = false,
    canAdd = !disabled && value.length < maxFiles,
    onProcessed,
}: UseFileFieldOptions): UseFileFieldValue {
    function addFiles(incoming: File[]) {
        if (disabled || incoming.length === 0) return;
        const { accepted, rejected } = partitionFiles(incoming, value, {
            maxFiles,
            maxSizeBytes,
            accept,
        });
        onProcessed?.();
        if (accepted.length > 0) onChange([...value, ...accepted]);
        if (rejected.length > 0) onReject?.(rejected);
    }

    return {
        canAdd,
        addFiles,
        inputProps: {
            onChange: (event) => {
                addFiles(Array.from(event.currentTarget.files ?? []));
                event.currentTarget.value = "";
            },
        },
        dropProps: {
            onDragOver: (event) => event.preventDefault(),
            onDrop: (event) => {
                event.preventDefault();
                if (disabled || dropDisabled) return;
                addFiles(Array.from(event.dataTransfer.files));
            },
        },
    };
}
