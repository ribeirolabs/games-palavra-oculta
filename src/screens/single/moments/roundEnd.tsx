import { HostControls } from "../../../components/HostControls/HostControls";
import { RoundEnd } from "../../../components/RoundEnd/RoundEnd";
import { useShortcuts } from "../../../hooks/useShortcuts";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";
import { isCovered } from "../covered";
import { SingleStage } from "../SingleScreen";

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
  // Under the results, seen only before they show: the word as it was left, and
  // hands without the cards this action earned, whose reveals still come.
  const { revealed = [] } = view.phase;
  const tiles = view.tiles.map((c, i) => (revealed.includes(i) ? null : c));
  const players = view.players.map((p) => {
    const earned = view.events.filter(
      (e) => e.kind === "cardEarned" && !e.fullHand && e.player === p.id,
    ).length;
    return { ...p, hand: p.hand.slice(0, p.hand.length - earned) };
  });
  return (
    <SingleStage
      view={{ ...view, tiles, players }}
      onCardClick={onCardClick}
      inert={covered}
      overlay={
        // AnimationQueue hides it while earlier scenes play on the stage.
        <div data-part="round-end" className="size-full texture-stone">
          <RoundEnd
            round={view.roundNumber}
            end={view.phase.end}
            tiles={view.tiles}
            revealed={view.phase.revealed}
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
        </div>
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
