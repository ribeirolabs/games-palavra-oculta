import { useEffect, useSyncExternalStore } from "react";

const KEY = "palavra-oculta:tv-heartbeat";
const BEAT_MS = 1000;
const STALE_MS = 4000;

/** For the TV tab: says it is alive, without touching the game record. */
export function useTvHeartbeat(): void {
  useEffect(() => {
    const beat = () => localStorage.setItem(KEY, String(Date.now()));
    const stop = () => localStorage.removeItem(KEY);
    beat();
    const id = setInterval(beat, BEAT_MS);
    window.addEventListener("pagehide", stop);
    return () => {
      clearInterval(id);
      window.removeEventListener("pagehide", stop);
      stop();
    };
  }, []);
}

function subscribe(onChange: () => void): () => void {
  const id = setInterval(onChange, BEAT_MS);
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY || event.key === null) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    clearInterval(id);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot(): boolean {
  return Date.now() - Number(localStorage.getItem(KEY) ?? 0) < STALE_MS;
}

/** For the lobby and admin: whether a TV tab in this browser is alive. */
export function useTvConnected(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot);
}

/** Opens or focuses the TV window. Call it from a click, so the popup blocker allows it. */
export function openTvWindow(): void {
  window.open(location.pathname + "?view=tv", "palavra-oculta-tv");
}
