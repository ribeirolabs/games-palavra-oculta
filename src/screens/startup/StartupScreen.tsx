import { useEffect } from "react";

import { StartupIntro } from "../../animations/anim-startup";
import type { Dispatch } from "../../storage/useGame";

export interface StartupScreenProps {
  dispatch: Dispatch;
}

// Keys that never open the lobby: modifiers alone, and Tab so the Jogar
// button stays reachable by keyboard.
const ignored = new Set(["Shift", "Control", "Alt", "Meta", "CapsLock", "Tab"]);

export function StartupScreen({ dispatch }: StartupScreenProps) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      if (ignored.has(event.key)) return;
      dispatch({ type: "openLobby" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dispatch]);

  return (
    <main className="h-dvh w-full">
      <StartupIntro
        mode="notebook"
        onPlay={() => dispatch({ type: "openLobby" })}
      />
    </main>
  );
}
