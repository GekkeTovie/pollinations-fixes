import { useEffect, useState } from "react";
import { API_BASE_URL } from "../../../config";
import type { ModelRunStat } from "../run-stats";

/** Reads the public model run statistics once on mount. */
export function useModelStats(): ModelRunStat[] | undefined {
    const [stats, setStats] = useState<ModelRunStat[]>();
    useEffect(() => {
        let active = true;
        fetch(`${API_BASE_URL}/models/stats`, {
            signal: AbortSignal.timeout(5000),
        })
            .then((response) => response.json())
            .then(({ data }: { data?: ModelRunStat[] }) => {
                if (active) setStats(data ?? []);
            })
            .catch(() => {
                if (active) setStats([]);
            });
        return () => {
            active = false;
        };
    }, []);
    return stats;
}
