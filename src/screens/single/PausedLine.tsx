import { HostControls } from "../../components/HostControls/HostControls";
import { t } from "../../i18n";
import type { MomentProps } from "../moment";
import { togglePause } from "./turnState";
import { undoAction } from "./undoAction";

/** The control line under the host's pause: only Continuar and Desfazer. */
export function PausedLine({
  view,
  dispatch,
}: Pick<MomentProps, "view" | "dispatch">) {
  return (
    <HostControls
      status={{
        text: t("wire-card-position.gamePaused"),
        action: {
          label: t("ui-host-controls.resume"),
          keys: [t("ui-host-controls.keySpace")],
          shortcut: "Space",
          tone: "gold",
          onClick: () => togglePause(view, dispatch),
        },
      }}
      actions={[undoAction(view, dispatch)]}
      onMenu={() =>
        dispatch({ type: "setPause", reason: "menu", paused: true })
      }
    />
  );
}
