import { adminTurn } from "../../../components/AdminTurn/variants";
import { CountdownRing } from "../../../components/CountdownRing/CountdownRing";
import {
  CancelIcon,
  StealPicker,
} from "../../../components/StealPicker/StealPicker";
import { heldByHost } from "../../../engine/reduce";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";
import { stealChoice, type StealChoice } from "../../steal";
import { AdminCenter } from "../AdminScreen";

/** "Qual carta de Davi?" over the target's cards, with the target moment's header. Clicks only: no keys (screens.md, Admin keyboard). */
const Steal: Moment = (props) => {
  const { view } = props;
  const choice = stealChoice(view);
  // Open card details and a waiting card take the center, as in the turn.
  if (!choice || view.cardDetails !== null || view.pendingCards.length > 0)
    return null;
  return <StealMoment {...props} choice={choice} />;
};

export default Steal;

const s = adminTurn();

function StealMoment({
  view,
  dispatch,
  choice,
}: MomentProps & { choice: StealChoice }) {
  const now = useNow();
  const { thief, target, pickable, canCancel } = choice;
  const { pauseReasons } = view;
  // A pause carried in: the engine refuses the pick until it ends.
  const paused = pauseReasons.includes("manual");
  const held = pauseReasons.some((r) => heldByHost.includes(r));

  return (
    <AdminCenter>
      <div className="relative">
        <StealPicker
          layout="admin"
          thief={thief}
          target={target}
          players={view.players}
          pickable={pickable}
          onPick={
            held
              ? undefined
              : (card) => dispatch({ type: "chooseSteal", from: target, card })
          }
          onCancel={
            canCancel && !held ? () => dispatch({ type: "undo" }) : undefined
          }
        />
        {/* Stops short of the picker's Cancelar, at the right of this row. */}
        <div
          className={`absolute top-4.5 left-0 ${paused ? "right-0" : "right-44"} ${s.head()}`}
        >
          {view.turnTimer && (
            <CountdownRing timer={view.turnTimer} now={now} size="xs" />
          )}
          <div className="flex min-w-0 flex-col">
            <div className={s.title()}>
              {t("ui-steal-picker.which", {
                name: view.players.find((p) => p.id === target)?.name ?? "",
              })}
            </div>
            <div className={s.subtitle()}>
              {/* The header reads as a heading: no closing period. */}
              {t("i18n-cards.card-steal.short").replace(/\.$/, "")}
            </div>
          </div>
          {/* As in the X-Ray pick: the picker's own Cancelar is hidden by now. */}
          {paused && (
            <div className="ml-auto flex shrink-0 items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  dispatch({
                    type: "setPause",
                    reason: "manual",
                    paused: false,
                  })
                }
                className={s.button()}
              >
                <svg
                  aria-hidden="true"
                  width={22}
                  height={22}
                  viewBox="0 0 24 24"
                  className="block shrink-0"
                >
                  <path d="M7 4l13 8-13 8z" fill="currentColor" />
                </svg>
                <span>{t("ui-host-controls.resume")}</span>
              </button>
              <button
                type="button"
                disabled
                className={s.button({ disabled: true })}
              >
                <CancelIcon size={22} />
                <span>{t("ui-target-picker.cancel")}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </AdminCenter>
  );
}
