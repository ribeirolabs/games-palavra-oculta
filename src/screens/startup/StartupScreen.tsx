import { t } from "../../i18n";
import type { Dispatch } from "../../storage/useGame";

export interface StartupScreenProps {
  dispatch: Dispatch;
}

// Placeholder until its screen task replaces it.
export function StartupScreen({ dispatch }: StartupScreenProps) {
  return (
    <main>
      <h1>{t("scaffold-app.startup")}</h1>
      <button type="button" onClick={() => dispatch({ type: "openLobby" })}>
        {t("scaffold-app.play")}
      </button>
    </main>
  );
}
