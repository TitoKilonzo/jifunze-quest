import { useCallback, useEffect, useState } from "react";
import { api } from "../services/api";

export function useApi<T>(path: string) {
  const [state, setState] = useState<{ path: string; data?: T; error?: string }>({ path });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let active = true;
    api<T>(path).then(
      (data) => active && setState({ path, data }),
      (e: Error) => active && setState({ path, error: e.message }),
    );
    return () => {
      active = false;
    };
  }, [path, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  // Never show the previous path's data while the new one loads.
  return state.path === path ? { ...state, reload } : { path, data: undefined, error: undefined, reload };
}
