import { AttackCountdown } from "../../../components/AttackCountdown/AttackCountdown";
import { HostControls } from "../../../components/HostControls/HostControls";
import { TargetPicker } from "../../../components/TargetPicker/TargetPicker";
import { isDefense } from "../../../engine/deck";
import type { Attack, CardId, PublicTimer } from "../../../engine/types";
import { useShortcuts, type Shortcuts } from "../../../hooks/useShortcuts";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";
import { isCovered } from "../covered";
import { SingleStage } from "../SingleScreen";
import { undoAction } from "../undoAction";

/** An attack waits for its target: the host plays a defense or lets it through, also after zero, and picks where a Deflect sends it. */
const Reaction: Moment = (props) => {
  const { phase, countdown } = props.view;
  if (phase.kind === "reaction" && countdown)
    return <Countdown {...props} attack={phase.attack} countdown={countdown} />;
  if (phase.kind === "choosingRedirectTarget")
    return <DeflectPick {...props} attack={phase.attack} />;
  return null;
};

export default Reaction;

/** The line under the host's pause: only Continuar and Desfazer. */
function PausedLine({
  view,
  dispatch,
}: Pick<MomentProps, "view" | "dispatch">) {
  return (
    <HostControls
      status={{ text: t("wire-card-position.gamePaused") }}
      actions={[
        {
          label: t("ui-host-controls.resume"),
          keys: [t("ui-host-controls.keySpace")],
          shortcut: "Space",
          tone: "gold",
          onClick: () =>
            dispatch({ type: "setPause", reason: "manual", paused: false }),
        },
        undoAction(view, dispatch),
      ]}
      onMenu={() =>
        dispatch({ type: "setPause", reason: "menu", paused: true })
      }
    />
  );
}

/** single-screen, "Ataque esperando a defesa". */
function Countdown({
  view,
  dispatch,
  onCardClick,
  attack,
  countdown,
}: MomentProps & { attack: Attack; countdown: PublicTimer }) {
  const now = useNow();
  const covered = isCovered(view);
  // The engine refuses both answers until it ends.
  const paused = view.pauseReasons.includes("manual");
  const hand = view.players.find((p) => p.id === attack.target)?.hand ?? [];
  // One button for two copies of a defense.
  const defenses = [
    ...new Set(
      hand.flatMap((c) => (!c.faceDown && isDefense(c.card) ? [c.card] : [])),
    ),
  ];
  const letThrough = () => dispatch({ type: "letAttackThrough" });
  const label = (card: CardId) => {
    const name = t(`i18n-cards.${card}.name`);
    // Three with "Usar" would cut Desfazer (single-screen-control-line).
    return defenses.length > 2
      ? name
      : t("ui-after-miss-prompt.use", { card: name });
  };

  const shortcuts: Shortcuts = {};
  if (!covered) {
    // As decision 127: Space resumes a pause, but never starts one here.
    if (paused)
      shortcuts.Space = () =>
        dispatch({ type: "setPause", reason: "manual", paused: false });
    else shortcuts.Escape = letThrough;
  }
  useShortcuts(shortcuts, { capture: true });

  return (
    <SingleStage
      view={view}
      inert={covered}
      overlay={
        <AttackCountdown
          attack={attack}
          players={view.players}
          countdown={countdown}
          turnTimer={view.turnTimer}
          now={now}
          tiles={view.tiles}
          prizePosition={view.prizePosition}
          playable={view.playable}
          onOpenAttack={() =>
            dispatch({ type: "openCardDetails", details: { kind: "attack" } })
          }
          onOpenDefense={(index) => onCardClick?.(attack.target, index)}
        />
      }
      controls={
        paused ? (
          <PausedLine view={view} dispatch={dispatch} />
        ) : (
          <HostControls
            tone="gold"
            lead={undoAction(view, dispatch)}
            actions={[
              ...defenses.map((card) => ({
                label: label(card),
                tone: "gold" as const,
                disabled: !view.playable.includes(card),
                onClick: () => dispatch({ type: "playDefense", card }),
              })),
              {
                label: t("ui-admin-choice.letThrough"),
                keys: [t("ui-host-controls.keyEsc")],
                shortcut: "Escape",
                tone: "neutral",
                onClick: letThrough,
              },
            ]}
            onMenu={() =>
              dispatch({ type: "setPause", reason: "menu", paused: true })
            }
          />
        )
      }
    />
  );
}

/** As the target pick, for a Deflect. */
function DeflectPick({
  view,
  dispatch,
  attack,
}: MomentProps & { attack: Attack }) {
  const now = useNow();
  const covered = isCovered(view);
  // The engine refuses the pick until it ends.
  const paused = view.pauseReasons.includes("manual");
  // Decision 110: Cancelar undoes the Deflect, back to the countdown. Only that
  // play, never something else done while picking.
  const canCancel = view.lastActionType === "playDefense" && !paused;
  const cancel = () => dispatch({ type: "undo" });

  const shortcuts: Shortcuts = {};
  if (!covered) {
    // Decision 127: Space resumes a pause, but never starts one during a pick.
    if (paused)
      shortcuts.Space = () =>
        dispatch({ type: "setPause", reason: "manual", paused: false });
    if (canCancel) shortcuts.Escape = cancel;
  }
  useShortcuts(shortcuts, { capture: true });

  return (
    <SingleStage
      view={view}
      inert={covered}
      overlay={
        // No onOpenCard: the Deflect already left the hand, so it has no details.
        <TargetPicker
          layout="stage"
          redirect
          card="deflect"
          chooser={attack.target}
          attacker={attack.from}
          players={view.players}
          nextPlayer={view.nextPlayer}
          tiles={view.tiles}
          prizePosition={view.prizePosition}
          pickable={view.targets}
          onPick={
            paused
              ? undefined
              : (target) => dispatch({ type: "chooseRedirectTarget", target })
          }
          onCancel={cancel}
          cancelDisabled={!canCancel}
          turnTimer={view.turnTimer}
          now={now}
        />
      }
      controls={
        paused ? (
          <PausedLine view={view} dispatch={dispatch} />
        ) : (
          <HostControls
            status={{ text: t("wire-reaction.hint") }}
            actions={[undoAction(view, dispatch)]}
            onMenu={() =>
              dispatch({ type: "setPause", reason: "menu", paused: true })
            }
          />
        )
      }
    />
  );
}
