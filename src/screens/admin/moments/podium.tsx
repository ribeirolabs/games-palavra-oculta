import { AdminMoment } from "../../../components/AdminMoment/AdminMoment";
import { adminButton } from "../../../components/AdminMoment/variants";
import { winnerLine } from "../../../components/Podium/lines";
import { t } from "../../../i18n";
import type { Moment } from "../../moment";
import { isCovered } from "../../single/covered";

/** host-panel-podium: who won and the two ways out. Clicks only: no keys (screens.md, Admin keyboard). */
const Podium: Moment = ({ view, dispatch }) => {
  // Open card details take the center, as at the round's end.
  if (view.phase.kind !== "podium" || view.cardDetails !== null) return null;
  const covered = isCovered(view);

  return (
    <AdminMoment
      timer={null}
      now={0}
      title={t("ui-podium.gameOver")}
      // Names are never cut: the line wraps, even inside one.
      subtitle={
        <span className="wrap-anywhere">{winnerLine(view.players)}</span>
      }
    >
      <div
        // In the narrowest center, a button is as wide as the center and its label wraps.
        className="mt-1.5 flex flex-wrap gap-3 *:max-w-full *:min-w-[min(--spacing(60),100%)] *:whitespace-normal"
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
        <button
          type="button"
          disabled={covered}
          // Split mode: the words page comes before the new game.
          onClick={() => dispatch({ type: "openWords" })}
          className={adminButton({
            size: "wide",
            tone: "gold",
            disabled: covered,
          })}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path
              d="M12 5a7 7 0 1 0 7 7"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
            />
            <path d="M11 0l7 5-7 5z" fill="currentColor" />
          </svg>
          {t("wire-podium.playAgain")}
        </button>
        <button
          type="button"
          disabled={covered}
          onClick={() => dispatch({ type: "backToLobby" })}
          className={adminButton({ size: "wide", disabled: covered })}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z" fill="currentColor" />
          </svg>
          {t("wire-podium.backToLobby")}
        </button>
      </div>
    </AdminMoment>
  );
};

export default Podium;
