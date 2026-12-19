import { choice } from "../../../components/AdminChoice/variants";
import { CountdownRing } from "../../../components/CountdownRing/CountdownRing";
import { TargetPicker } from "../../../components/TargetPicker/TargetPicker";
import type { CardPlay, PlayerId } from "../../../engine/types";
import { useShortcuts, type Shortcuts } from "../../../hooks/useShortcuts";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";
import { isCovered } from "../../single/covered";
import { AdminCenter } from "../AdminScreen";

/** host-panel, "Escolhendo o alvo de um ataque": "Bloqueio em quem?" over the player tiles. */
const Target: Moment = (props) => {
  const { view } = props;
  // Open card details take the center, as in the turn.
  if (view.phase.kind !== "choosingTarget" || view.cardDetails !== null)
    return null;
  return <TargetMoment {...props} play={view.phase.play} />;
};

export default Target;

const s = choice();

function TargetMoment({
  view,
  dispatch,
  play,
}: MomentProps & { play: CardPlay }) {
  const now = useNow();
  const pick = (target: PlayerId) => dispatch({ type: "chooseTarget", target });
  // Decision 110: Cancelar undoes the play, card and time back. Only that play,
  // never something else done while picking.
  const canCancel = view.lastActionType === "playCard";
  const cancel = () => dispatch({ type: "undo" });

  const shortcuts: Shortcuts = {};
  if (!isCovered(view)) {
    // The numbers the single screen shows: pickable players in turn order.
    view.targets.forEach((target, i) => {
      shortcuts[String(i + 1)] = () => pick(target);
    });
    if (canCancel) shortcuts.Escape = cancel;
  }
  useShortcuts(shortcuts, { capture: true });

  return (
    <AdminCenter>
      <div className="relative">
        <TargetPicker
          layout="admin"
          card={play.card}
          chooser={play.player}
          players={view.players}
          nextPlayer={view.nextPlayer}
          pickable={view.targets}
          onPick={pick}
          onCancel={canCancel ? cancel : undefined}
        />
        {/* Left of the picker's Cancelar, which sits at the right of this row. */}
        <div className={`absolute top-4.5 left-0 h-24 ${s.head()}`}>
          {view.turnTimer && (
            <CountdownRing timer={view.turnTimer} now={now} size="xs" />
          )}
          <div className="flex flex-col">
            <div className={s.title()}>
              {t("wire-card-target.title", {
                card: t(`i18n-cards.${play.card}.name`),
              })}
            </div>
            <div className={s.subtitle()}>
              {t(`i18n-cards.${play.card}.short`)}
            </div>
          </div>
        </div>
      </div>
    </AdminCenter>
  );
}
