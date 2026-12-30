"use client";

import { useCallback, useEffect } from "react";

/**
 * Su smartphone la tastiera virtuale copre la parte bassa della pagina.
 * Le variabili --vvh e --vv-top seguono l'area visibile reale così composer e
 * barra dei token restano sopra la tastiera.
 */
export function useVisualViewport() {
  const update = useCallback(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    document.documentElement.style.setProperty("--vvh", `${viewport.height}px`);
    document.documentElement.style.setProperty("--vv-top", `${viewport.offsetTop}px`);
  }, []);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, [update]);
}
