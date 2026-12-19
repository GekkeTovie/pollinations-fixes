import { useEffect } from "react";
import { acquireDocumentFileDropGuard } from "../lib/document-file-drop-guard.ts";

/** Keeps a near-miss file drop from navigating the browser away. */
export function useDocumentFileDropGuard(): void {
    useEffect(() => acquireDocumentFileDropGuard(document), []);
}
