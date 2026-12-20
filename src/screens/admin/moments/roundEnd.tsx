import { tv } from "tailwind-variants";

import { choice } from "../../../components/AdminChoice/variants";
import { roundEndLines } from "../../../components/RoundEnd/lines";
import { t } from "../../../i18n";
import type { Moment } from "../../moment";
import { isCovered } from "../../single/covered";
import { AdminCenter } from "../AdminScreen";

const nextButton = tv({
  base: "mt-8 flex h-19.5 min-w-82.5 items-center justify-center gap-2.5 rounded-[10px] border-2 px-6 text-[26px] leading-[1.1] font-bold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260",
  variants: {
    disabled: {
      false:
        "cursor-pointer border-gold-175 bg-linear-to-b from-gold-260 to-gold-465 text-wood-900 shadow-drop-3",
      // Decision 35: a disabled button is flat, grey and at 60%.
      true: "cursor-default border-iron-800 bg-iron-910 text-iron-440 opacity-60",
    },
  },
});

/** host-panel-round-end: how the round ended and the way on. Clicks only: no keys (screens.md, Admin keyboard). */
const RoundEnd: Moment = ({ view, dispatch }) => {
  const { phase, afterRound } = view;
  // Open card details and a waiting card take the center, as in the turn.
  if (
    phase.kind !== "roundEnd" ||
    view.cardDetails !== null ||
    view.pendingCards.length > 0
  )
    return null;

  const { title, detail, last } = roundEndLines(
    phase.end,
    view.players,
    afterRound?.lastPlace ?? [],
  );
  const subtitle = last ?? detail;
  // Not the host's pause: the next round then starts paused (owner decision 132).
  const covered = isCovered(view);
  const s = choice();

  return (
    <AdminCenter>
      <div className="pt-4.5 font-ui">
        <div className="wrap-break-word">
          <h2 className={s.title()}>{title}</h2>
          {subtitle && <p className={s.subtitle()}>{subtitle}</p>}
        </div>
        <button
          type="button"
          disabled={covered}
          onClick={() => dispatch({ type: "nextRound" })}
          className={nextButton({ disabled: covered })}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-6.5 flex-none fill-current"
          >
            <path d="M7 4l13 8-13 8z" />
          </svg>
          {t(
            afterRound?.podium
              ? "screen-single.toPodium"
              : "screen-single.nextRound",
          )}
        </button>
      </div>
    </AdminCenter>
  );
};

export default RoundEnd;
