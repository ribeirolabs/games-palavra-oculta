import { AfterMissPrompt } from "../../../components/AfterMissPrompt/AfterMissPrompt";
import {
  HostControls,
  type HostAction,
} from "../../../components/HostControls/HostControls";
import type { CardId, Phase } from "../../../engine/types";
import { useShortcuts, type Shortcuts } from "../../../hooks/useShortcuts";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { MomentProps } from "../../moment";
import { isCovered } from "../covered";
import { SingleStage } from "../SingleScreen";
import { undoAction } from "../undoAction";

type AfterMissPhase = Extract<Phase, { kind: "afterMiss" }>;

/** single-screen, "Pausa depois de um erro": the host uses the card or moves on, also after zero. */
function AfterMiss({
  view,
  dispatch,
  onCardClick,
  phase,
}: MomentProps & { phase: AfterMissPhase }) {
  const now = useNow();
  const player = view.players.find((p) => p.id === phase.player);
  const covered = isCovered(view);
  const playCard = (card: CardId) =>
    dispatch({ type: "playCard", player: phase.player, card });
  const decline = () => dispatch({ type: "declineAfterMiss" });

  const shortcuts: Shortcuts = {};
  if (!covered) {
    phase.cards.forEach((card, i) => {
      shortcuts[String(i + 1)] = () => playCard(card);
    });
    shortcuts.Escape = decline;
  }
  useShortcuts(shortcuts, { capture: true });

  return (
    <SingleStage
      view={view}
      onCardClick={onCardClick}
      inert={covered}
      overlay={
        view.countdown && (
          <AfterMissPrompt
            layout="stage"
            playerName={player?.name ?? phase.player}
            cards={phase.cards}
            miss={
              phase.missed
                ? { kind: "letter", letter: phase.missed }
                : { kind: "guess" }
            }
            countdown={view.countdown}
            now={now}
            onOpenCard={(card) => {
              const index =
                player?.hand.findIndex(
                  (held) => !held.faceDown && held.card === card,
                ) ?? -1;
              if (index >= 0) onCardClick?.(phase.player, index);
            }}
          />
        )
      }
      controls={
        <HostControls
          tone="gold"
          lead={undoAction(view, dispatch)}
          actions={[
            ...phase.cards.map((card, i): HostAction => ({
              label: t("wire-after-miss.use"),
              keys: [String(i + 1)],
              shortcut: String(i + 1),
              tone: "gold",
              onClick: () => playCard(card),
            })),
            {
              label: t("ui-after-miss-prompt.decline"),
              keys: [t("ui-host-controls.keyEsc")],
              shortcut: "Escape",
              tone: "neutral",
              onClick: decline,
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

/**
 * A function declaration: `fallbacks.stories.tsx` imports this file before
 * `SingleScreen`, whose eager glob then reads the export mid-cycle.
 */
export default function AfterMissMoment(props: MomentProps) {
  return props.view.phase.kind === "afterMiss" ? (
    <AfterMiss {...props} phase={props.view.phase} />
  ) : null;
}
