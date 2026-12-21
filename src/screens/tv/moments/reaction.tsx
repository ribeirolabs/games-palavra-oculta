import { AttackCountdown } from "../../../components/AttackCountdown/AttackCountdown";
import { TargetPicker } from "../../../components/TargetPicker/TargetPicker";
import type { Attack, PublicTimer, PublicView } from "../../../engine/types";
import { useNow } from "../../../hooks/useTicker";
import type { Moment } from "../../moment";

/** tv-attack: the defense countdown, and the Deflect pick. The host answers in the admin; the TV only shows it. */
const Reaction: Moment<PublicView> = ({ view }) => {
  const { phase, countdown } = view;
  if (phase.kind === "reaction" && countdown)
    return (
      <Countdown view={view} attack={phase.attack} countdown={countdown} />
    );
  if (phase.kind !== "choosingRedirectTarget") return null;
  return (
    <TargetPicker
      layout="stage"
      redirect
      card="deflect"
      chooser={phase.attack.target}
      players={view.players}
      nextPlayer={view.nextPlayer}
      tiles={view.tiles}
      prizePosition={view.prizePosition}
    />
  );
};

export default Reaction;

function Countdown({
  view,
  attack,
  countdown,
}: {
  view: PublicView;
  attack: Attack;
  countdown: PublicTimer;
}) {
  const now = useNow();
  return (
    <AttackCountdown
      attack={attack}
      players={view.players}
      countdown={countdown}
      turnTimer={view.turnTimer}
      now={now}
      tiles={view.tiles}
      prizePosition={view.prizePosition}
    />
  );
}
