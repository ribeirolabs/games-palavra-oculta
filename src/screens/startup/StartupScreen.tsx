import { useEffect } from "react";

import { StartupIntro } from "../../animations/anim-startup";
import { isStartKey } from "../../components/Startup/startKey";
import { playClick } from "../../sounds/click";
import type { Dispatch } from "../../storage/useGame";

export interface StartupScreenProps {
  dispatch: Dispatch;
}

export function StartupScreen({ dispatch }: StartupScreenProps) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!isStartKey(event)) return;
      playClick();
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
