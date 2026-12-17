import { HostControls } from "../../../components/HostControls/HostControls";
import { Podium } from "../../../components/Podium/Podium";
import { Stage } from "../../../components/Stage/Stage";
import { useShortcuts } from "../../../hooks/useShortcuts";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";

/** Plain fallback until `wire-podium`: the winners and the two ways out. */
function PodiumFallback({ view, dispatch }: MomentProps) {
  const covered =
    view.pendingCards.length > 0 ||
    view.cardDetails !== null ||
    view.pauseReasons.includes("menu");
  const playAgain = () => dispatch({ type: "playAgain" });
  useShortcuts(covered ? {} : { Enter: playAgain }, { capture: true });

  return (
    <div className="fixed inset-0" inert={covered}>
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
                label: t("single-fallbacks.backToLobby"),
                tone: "outline",
                onClick: () => dispatch({ type: "backToLobby" }),
              },
              {
                label: t("single-fallbacks.playAgain"),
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
  props.view.phase.kind === "podium" ? <PodiumFallback {...props} /> : null;

export default PodiumMoment;
