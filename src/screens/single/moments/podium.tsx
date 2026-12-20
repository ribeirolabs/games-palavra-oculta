import { HostControls } from "../../../components/HostControls/HostControls";
import { Podium } from "../../../components/Podium/Podium";
import { Stage } from "../../../components/Stage/Stage";
import { useRevealing } from "../../../hooks/useRevealing";
import { useShortcuts } from "../../../hooks/useShortcuts";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";
import { isCovered } from "../covered";

/** The final places and the two ways out. Enter waits for the scene, so a second press on "Ver o pódio" doesn't start a new game. */
function GameEnd({
  view,
  dispatch,
  revealing,
}: MomentProps & { revealing: boolean }) {
  const covered = isCovered(view);
  const playAgain = () => dispatch({ type: "playAgain" });
  useShortcuts(covered || revealing ? {} : { Enter: playAgain }, {
    capture: true,
  });

  return (
    <div
      className="fixed inset-0"
      inert={covered}
      // "Jogar de novo" shows up where "Ver o pódio" was, and can't be undone:
      // the second click of a double-click there does nothing, and leaves no focus
      // for the next Enter to press.
      onMouseDownCapture={(event) => {
        if (event.detail > 1) event.preventDefault();
      }}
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
                keys: revealing ? undefined : [t("ui-host-controls.keyEnter")],
                shortcut: revealing ? undefined : "Enter",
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

const PodiumMoment: Moment = (props) => {
  // Before the phase check: it must be mounted when the podium arrives.
  const revealing = useRevealing(props.view);
  return props.view.phase.kind === "podium" ? (
    <GameEnd {...props} revealing={revealing} />
  ) : null;
};

export default PodiumMoment;
