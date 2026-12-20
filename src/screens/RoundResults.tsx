import { RoundEnd } from "../components/RoundEnd/RoundEnd";
import type { PublicView } from "../engine/types";

/** The round's results over the stage, for the single screen and the TV. */
export function RoundResults({ view }: { view: PublicView }) {
  if (view.phase.kind !== "roundEnd") return null;
  return (
    // AnimationQueue hides it while earlier scenes play on the stage. No
    // `texture-stone` here: the stage's overlay would paint it even then.
    // `isolate`: the pedestals' z-index must stay under the layers above.
    <div data-part="round-end" className="isolate size-full">
      <RoundEnd
        round={view.roundNumber}
        end={view.phase.end}
        tiles={view.tiles}
        revealed={view.phase.revealed}
        prizePosition={view.prizePosition}
        players={view.players.map(
          ({ id, name, score, roundPoints, doublePoints }) => ({
            id,
            name,
            score,
            roundPoints,
            doublePoints,
          }),
        )}
        lastPlace={view.afterRound?.lastPlace ?? []}
        podium={view.afterRound?.podium ?? false}
      />
    </div>
  );
}
