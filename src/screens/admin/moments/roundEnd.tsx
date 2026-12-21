import {
  AdminMoment,
  NamedText,
} from "../../../components/AdminMoment/AdminMoment";
import { adminButton } from "../../../components/AdminMoment/variants";
import { roundEndLines } from "../../../components/RoundEnd/lines";
import { t } from "../../../i18n";
import type { Moment } from "../../moment";
import { isCovered } from "../../single/covered";

/** host-panel-round-end: how the round ended and the way on. Clicks only: no keys (screens.md, Admin keyboard). */
const RoundEnd: Moment = ({ view, dispatch }) => {
  const { phase, afterRound } = view;
  // Open card details, a waiting card and the last-place cards take the center, as in the turn.
  if (
    phase.kind !== "roundEnd" ||
    view.cardDetails !== null ||
    view.pendingCards.length > 0 ||
    view.lastPlaceCards !== null
  )
    return null;

  const { end } = phase;
  const { title, detail, last } = roundEndLines(
    end,
    view.players,
    afterRound?.lastPlace ?? [],
  );
  // Unknown once the guesser has left the game: the title then names no one.
  const guesser =
    end.kind === "guessed"
      ? view.players.find((p) => p.id === end.by)?.name
      : undefined;
  // Not the host's pause: the next round then starts paused (owner decision 132).
  const covered = isCovered(view);

  return (
    <AdminMoment
      timer={null}
      now={0}
      title={
        guesser === undefined ? (
          title
        ) : (
          <NamedText text={t("ui-round-end.guessed")} name={guesser} />
        )
      }
      subtitle={last ?? detail}
    >
      <button
        type="button"
        disabled={covered}
        onClick={() => dispatch({ type: "nextRound" })}
        className={`mt-1.5 ${adminButton({ size: "wide", tone: "gold", disabled: covered })}`}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="fill-current">
          <path d="M7 4l13 8-13 8z" />
        </svg>
        {t(
          afterRound?.podium
            ? "screen-single.toPodium"
            : "screen-single.nextRound",
        )}
      </button>
    </AdminMoment>
  );
};

export default RoundEnd;
