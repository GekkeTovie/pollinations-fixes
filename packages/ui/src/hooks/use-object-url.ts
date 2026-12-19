import { useEffect, useState } from "react";

/** A blob URL for a file or blob, revoked when the source changes or unmounts. */
export function useObjectUrl(
    source: Blob | MediaSource | null | undefined,
): string {
    const [url, setUrl] = useState("");

    useEffect(() => {
        if (!source) {
            setUrl("");
            return;
        }
        const next = URL.createObjectURL(source);
        setUrl(next);
        return () => URL.revokeObjectURL(next);
    }, [source]);

    return url;
}
