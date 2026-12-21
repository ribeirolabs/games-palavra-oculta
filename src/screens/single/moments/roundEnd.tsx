import { HostControls } from "../../../components/HostControls/HostControls";
import { useShortcuts } from "../../../hooks/useShortcuts";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";
import { isCovered } from "../covered";
import { SingleStage } from "../SingleScreen";

/** The round's results, which `SingleStage` draws, then the next round or the podium. */
const RoundEndMoment: Moment = (props) =>
  props.view.phase.kind === "roundEnd" ? <Results {...props} /> : null;

export default RoundEndMoment;

function Results({ view, dispatch, onCardClick }: MomentProps) {
  const covered = isCovered(view);
  const podium = view.afterRound?.podium ?? false;
  const next = () => dispatch({ type: "nextRound" });
  // The full-hand choice's scene still plays over the results (useHeldRoundEnd).
  const choosing = view.pauseReasons.includes("incomingCard");
  useShortcuts(covered || choosing ? {} : { Enter: next });

  return (
    <SingleStage
      view={view}
      onCardClick={onCardClick}
      inert={covered}
      controls={
        <HostControls
          actions={[
            {
              label: t(
                podium ? "screen-single.toPodium" : "screen-single.nextRound",
              ),
              keys: [t("ui-host-controls.keyEnter")],
              shortcut: "Enter",
              tone: "gold",
              disabled: choosing,
              onClick: next,
            },
          ]}
          onMenu={() =>
            dispatch({ type: "setPause", reason: "menu", paused: true })
          }
        />
      }
    />
  );
}
