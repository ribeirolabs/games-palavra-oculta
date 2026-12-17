import type { GameState } from "../../engine/types";
import { t } from "../../i18n";

export interface TvScreenProps {
  state: GameState | null;
}

// Placeholder until its screen task replaces it. Read-only: no dispatch.
export function TvScreen({ state }: TvScreenProps) {
  return (
    <main data-phase={state?.phase.kind ?? "none"}>
      <h1>{t("scaffold-app.tv")}</h1>
    </main>
  );
}
