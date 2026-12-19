import { choice } from "../../../components/AdminChoice/variants";
import { Alphabet } from "../../../components/Alphabet/Alphabet";
import { AdminPick } from "../../../components/XRayPick/XRayPick";
import { heldByHost } from "../../../engine/reduce";
import type { CardPlay } from "../../../engine/types";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";
import { AdminCenter } from "../AdminScreen";

/** host-panel-banned-letter: the host clicks a free letter. Clicks only: no keys (screens.md, Admin keyboard). */
const BannedLetter: Moment = (props) => {
  const { view } = props;
  // Open card details and a waiting card take the center, as in the turn.
  if (
    view.phase.kind !== "choosingLetter" ||
    view.cardDetails !== null ||
    view.pendingCards.length > 0
  )
    return null;
  return <BannedLetterMoment {...props} play={view.phase.play} />;
};

export default BannedLetter;

function BannedLetterMoment({
  view,
  dispatch,
  play,
}: MomentProps & { play: CardPlay }) {
  const now = useNow();
  const paused = view.pauseReasons.includes("manual");
  const held = view.pauseReasons.some((r) => heldByHost.includes(r));
  // Decision 110: Cancelar undoes the play, card and time back. Only that play,
  // never something else done while picking.
  const canCancel = view.lastActionType === "playCard" && !held;
  const name = view.players.find((p) => p.id === play.player)?.name ?? "";

  return (
    <AdminCenter>
      <AdminPick
        card={play.card}
        title={t("wire-card-letter.title")}
        hint={t("wire-card-letter.adminHint")}
        playerName={name}
        turnTimer={view.turnTimer}
        now={now}
        paused={paused}
        onCancel={canCancel ? () => dispatch({ type: "undo" }) : undefined}
        onResume={() =>
          dispatch({ type: "setPause", reason: "manual", paused: !paused })
        }
      >
        <Alphabet
          letters={view.letters}
          size="admin"
          pick={held ? "paused" : "open"}
          onLetter={
            held
              ? undefined
              : (letter) => dispatch({ type: "chooseLetter", letter })
          }
          buttonLabel={(letter) => t("wire-card-letter.ban", { letter })}
        />
        <div className="pt-4">
          <div className={choice().subtitle()}>
            {t("wire-card-letter.until", { name })}
          </div>
        </div>
      </AdminPick>
    </AdminCenter>
  );
}
