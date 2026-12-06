import { useEffect, useState } from "react";

const KEY = "jq-3d";

function hasWebGL() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

function stored() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** Per-device choice. 3D starts off on data-saver connections and where WebGL is missing. */
export function use3d() {
  const [supported] = useState(hasWebGL);
  const [enabled, setEnabled] = useState(() => {
    const saved = stored();
    if (saved) return saved === "on";
    return !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  });
  const toggle = () =>
    setEnabled((value) => {
      try {
        localStorage.setItem(KEY, value ? "off" : "on");
      } catch {
        // Private mode: the choice lasts for this visit only.
      }
      return !value;
    });
  return { supported, enabled: supported && enabled, toggle };
}

export function useReducedMotion() {
  const query = "(prefers-reduced-motion: reduce)";
  const [reduced, setReduced] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setReduced(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return reduced;
}
