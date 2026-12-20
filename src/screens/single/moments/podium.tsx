import { HostControls } from "../../../components/HostControls/HostControls";
import { Podium } from "../../../components/Podium/Podium";
import { Stage } from "../../../components/Stage/Stage";
import { useShortcuts } from "../../../hooks/useShortcuts";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";
import { isCovered } from "../covered";

/** The final places and the two ways out. */
function GameEnd({ view, dispatch }: MomentProps) {
  const covered = isCovered(view);
  const playAgain = () => dispatch({ type: "playAgain" });
  useShortcuts(covered ? {} : { Enter: playAgain }, { capture: true });

  return (
    <div
      className="fixed inset-0"
      inert={covered}
      // "Jogar de novo" shows up where "Ver o pódio" was, and can't be undone:
      // the second click of a double-click there does nothing.
      onClickCapture={(event) => {
        if (event.detail > 1) event.stopPropagation();
      }}
    >
      <Stage
        players={null}
        word={null}
        info={null}
        footer={null}
        overlay={<Podium players={view.players} />}
        controls={
          <HostControls
            actions={[
              {
                label: t("wire-podium.backToLobby"),
                tone: "outline",
                onClick: () => dispatch({ type: "backToLobby" }),
              },
              {
                label: t("wire-podium.playAgain"),
                keys: [t("ui-host-controls.keyEnter")],
                shortcut: "Enter",
                tone: "gold",
                onClick: playAgain,
              },
            ]}
            onMenu={() =>
              dispatch({ type: "setPause", reason: "menu", paused: true })
            }
          />
        }
      />
    </div>
  );
}

const PodiumMoment: Moment = (props) =>
  props.view.phase.kind === "podium" ? <GameEnd {...props} /> : null;

export default PodiumMoment;
