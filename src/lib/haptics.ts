"use client";

/** Vibrazione breve dove disponibile: feedback tattile al tocco. */
export function haptic(ms = 8) {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(ms);
  } catch {
    // Nessuna vibrazione disponibile.
  }
}
