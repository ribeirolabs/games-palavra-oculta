import type { GameState } from "../../engine/types";
import { t } from "../../i18n";
import type { Dispatch } from "../../storage/useGame";

export interface AdminScreenProps {
  state: GameState;
  dispatch: Dispatch;
}

// Placeholder until its screen task replaces it.
export function AdminScreen({ state }: AdminScreenProps) {
  return (
    <main data-phase={state.phase.kind}>
      <h1>{t("scaffold-app.admin")}</h1>
    </main>
  );
}
