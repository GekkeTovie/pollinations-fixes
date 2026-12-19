import { useCallback, useEffect, useRef } from "react";
import { useAgentChat } from "./use-agent-chat";

export type UseAgentRunOptions = {
    agentId?: string;
    upload: (file: File) => Promise<string>;
    linkImages?: boolean;
    onSent?: () => void;
};

/** Agent conversation plus one send-or-stop action for the Playground button. */
export function useAgentRun({
    agentId,
    upload,
    linkImages = false,
    onSent,
}: UseAgentRunOptions) {
    const chat = useAgentChat(agentId, upload, linkImages);
    const onSentRef = useRef(onSent);
    useEffect(() => {
        onSentRef.current = onSent;
    }, [onSent]);
    const run = useCallback(
        (prompt: string, files: File[] = []) => {
            if (chat.busy) {
                chat.stop();
                return;
            }
            chat.send(prompt, files);
            onSentRef.current?.();
        },
        [chat],
    );
    return { chat, run };
}
