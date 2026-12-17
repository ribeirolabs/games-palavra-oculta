import type { GameState } from "../../engine/types";
import { t } from "../../i18n";
import type { Dispatch } from "../../storage/useGame";

export interface SingleScreenProps {
  state: GameState;
  dispatch: Dispatch;
}

// Placeholder until its screen task replaces it.
export function SingleScreen({ state }: SingleScreenProps) {
  return (
    <main data-phase={state.phase.kind}>
      <h1>{t("scaffold-app.single")}</h1>
    </main>
  );
}
