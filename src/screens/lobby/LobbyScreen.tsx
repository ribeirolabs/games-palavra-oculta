import type { GameState } from "../../engine/types";
import { t } from "../../i18n";
import type { Dispatch } from "../../storage/useGame";

export interface LobbyScreenProps {
  state: GameState;
  dispatch: Dispatch;
}

// Placeholder until its screen task replaces it.
export function LobbyScreen({ state }: LobbyScreenProps) {
  return (
    <main data-phase={state.phase.kind}>
      <h1>{t("scaffold-app.lobby")}</h1>
    </main>
  );
}
