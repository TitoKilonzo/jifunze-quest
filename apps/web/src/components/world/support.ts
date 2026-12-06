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

/**
 * Learners never see a switch. The scene shows wherever it can run and the plain list takes over
 * on data-saver connections and devices without WebGL. localStorage "jq-3d" = "off" is a hidden
 * override for support staff and tests.
 */
export function use3d() {
  const [enabled] = useState(() => {
    if (stored() === "off") return false;
    return hasWebGL() && !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  });
  return { enabled };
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
