import type { ModelCategory, ModelInfo } from "@pollinations/sdk";
import { useMemo } from "react";

export type ModelSelectorCategory = ModelCategory;

const CATEGORY_LABELS: Record<ModelSelectorCategory, string> = {
    image: "Image",
    video: "Video",
    text: "Text",
    decision: "Decision",
    audio: "Audio",
    "3d": "3D",
    embedding: "Embeddings",
    realtime: "Realtime",
};

/** Human-readable label for a model category, e.g. "embedding" -> "Embeddings". */
export function modelCategoryLabel(category: ModelSelectorCategory): string {
    return CATEGORY_LABELS[category];
}

export type UseModelOptionsOptions = {
    models: readonly ModelInfo[];
    category: ModelSelectorCategory;
    value: string;
};

export type UseModelOptionsValue = {
    /** Models in the current category, sorted by id. */
    options: ModelInfo[];
    current: ModelInfo | undefined;
    label: string;
    accessibleLabel: string;
};

export function modelId(model: ModelInfo): string {
    return model.id ?? model.name;
}

/** Filtered and sorted choices for a model dropdown, plus its labels. */
export function useModelOptions({
    models,
    category,
    value,
}: UseModelOptionsOptions): UseModelOptionsValue {
    const options = useMemo(
        () =>
            models
                .filter((model) => model.category === category)
                .sort((a, b) => modelId(a).localeCompare(modelId(b))),
        [models, category],
    );
    const current = useMemo(
        () => models.find((model) => modelId(model) === value),
        [models, value],
    );
    const label = current ? (current.title ?? current.name) : "Select";
    const accessibleLabel = current
        ? `${CATEGORY_LABELS[category]} model: ${label}`
        : `Select ${CATEGORY_LABELS[category].toLowerCase()} model`;
    return { options, current, label, accessibleLabel };
}
