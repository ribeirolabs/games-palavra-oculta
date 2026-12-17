import { HostControls } from "../../../components/HostControls/HostControls";
import { RoundEnd } from "../../../components/RoundEnd/RoundEnd";
import type { HostView } from "../../../engine/types";
import { useShortcuts } from "../../../hooks/useShortcuts";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";
import { SingleStage } from "../SingleScreen";

/**
 * A single-fallbacks layer covers the stage: inert, no shortcuts. Kept in step
 * with that plan's layer table, and with the copy in the other moment (a moment
 * file may only export its component).
 */
function isCovered(view: HostView): boolean {
  return (
    view.cardDetails !== null ||
    view.pendingCards.length > 0 ||
    view.pauseReasons.includes("menu") ||
    view.pauseReasons.includes("peek")
  );
}

/** The round's results, then the next round or the podium. */
const RoundEndMoment: Moment = (props) =>
  props.view.phase.kind === "roundEnd" ? <Results {...props} /> : null;

export default RoundEndMoment;

function Results({ view, dispatch, onCardClick }: MomentProps) {
  const covered = isCovered(view);
  const podium = view.afterRound?.podium ?? false;
  const next = () => dispatch({ type: "nextRound" });
  useShortcuts(covered ? {} : { Enter: next });

  if (view.phase.kind !== "roundEnd") return null;
  return (
    <SingleStage
      view={view}
      onCardClick={onCardClick}
      inert={covered}
      overlay={
        <RoundEnd
          round={view.roundNumber}
          end={view.phase.end}
          tiles={view.tiles}
          prizePosition={view.prizePosition}
          players={view.players.map(({ id, name, score, roundPoints }) => ({
            id,
            name,
            score,
            roundPoints,
          }))}
          lastPlace={view.afterRound?.lastPlace ?? []}
          podium={podium}
        />
      }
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
