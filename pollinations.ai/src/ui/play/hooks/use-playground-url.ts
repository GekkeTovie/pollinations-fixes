import { useNavigate, useSearch } from "@tanstack/react-router";
import {
    type Dispatch,
    type SetStateAction,
    useCallback,
    useEffect,
    useState,
} from "react";
import {
    PLAY_SEARCH_KEYS,
    type PlaySearch,
} from "../../../routes/-play-search";

// Kept in memory so leaving /play and coming back restores the last inputs,
// result and any run still in flight. Connect saves selected files for the redirect.
let lastInputs: PlaySearch | undefined;

const DECISION_KEYS = ["prompt", "question", "choices", "levels"];

export type UsePlaygroundUrlParamsValue = {
    params: PlaySearch;
    setParams: Dispatch<SetStateAction<PlaySearch>>;
    setParam: (key: keyof PlaySearch, value: string) => void;
    syncUrl: (values: PlaySearch) => void;
};

/**
 * Reads Play inputs from the URL, or the last visit when the URL has no Play
 * keys, and writes them back with router navigation.
 */
export function usePlaygroundUrlParams(): UsePlaygroundUrlParamsValue {
    const urlSearch = useSearch({ from: "/play" });
    const navigate = useNavigate({ from: "/play" });
    // A URL with Play keys wins; a bare /play restores the last inputs.
    const [params, setParams] = useState<PlaySearch>(() =>
        PLAY_SEARCH_KEYS.some((key) => urlSearch[key] !== undefined)
            ? (Object.fromEntries(
                  PLAY_SEARCH_KEYS.map((key) => [key, urlSearch[key]]),
              ) as PlaySearch)
            : (lastInputs ?? {}),
    );
    // Writes one tab's inputs and clears the other tab's from the URL.
    const syncUrl = useCallback(
        (values: PlaySearch) => {
            void navigate({
                replace: true,
                // Typing must not scroll the page.
                resetScroll: false,
                search: (prev) => ({
                    ...prev,
                    ...Object.fromEntries(
                        PLAY_SEARCH_KEYS.map((key) => [
                            key,
                            values.task === "decide" &&
                            DECISION_KEYS.includes(key)
                                ? values[key]
                                : values[key] || undefined,
                        ]),
                    ),
                }),
            });
        },
        [navigate],
    );
    const setParam = useCallback(
        (key: keyof PlaySearch, value: string) =>
            setParams((previous) => ({ ...previous, [key]: value })),
        [],
    );
    return { params, setParams, setParam, syncUrl };
}

/** Saves the latest inputs in memory and mirrors them to the URL. */
export function usePlaygroundUrlSync(
    values: PlaySearch,
    syncUrl: (values: PlaySearch) => void,
): void {
    useEffect(() => {
        lastInputs = values;
        syncUrl(values);
    }, [values, syncUrl]);
}
