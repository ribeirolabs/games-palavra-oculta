import { AfterMissPrompt } from "../../../components/AfterMissPrompt/AfterMissPrompt";
import { HostControls } from "../../../components/HostControls/HostControls";
import { Stage } from "../../../components/Stage/Stage";
import type { Phase } from "../../../engine/types";
import { useShortcuts } from "../../../hooks/useShortcuts";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";

type AfterMissPhase = Extract<Phase, { kind: "afterMiss" }>;

/** Plain fallback until `wire-after-miss`: the pause can only be declined. */
function AfterMiss({
  view,
  dispatch,
  phase,
}: MomentProps & { phase: AfterMissPhase }) {
  const now = useNow();
  const player = view.players.find((p) => p.id === phase.player);
  // The layers above take the keys and the clicks.
  const covered =
    view.pendingCards.length > 0 ||
    view.cardDetails !== null ||
    view.pauseReasons.includes("menu");
  const decline = () => dispatch({ type: "declineAfterMiss" });
  useShortcuts(covered ? {} : { Escape: decline }, { capture: true });

  return (
    <div className="fixed inset-0" inert={covered}>
      <Stage
        players={null}
        word={null}
        info={null}
        footer={null}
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
                if (index >= 0)
                  dispatch({
                    type: "openCardDetails",
                    details: { owner: phase.player, index },
                  });
              }}
            />
          )
        }
        controls={
          <HostControls
            actions={[
              {
                label: t("ui-after-miss-prompt.decline"),
                keys: [t("ui-host-controls.keyEsc")],
                shortcut: "Escape",
                onClick: decline,
              },
            ]}
            onMenu={() =>
              dispatch({ type: "setPause", reason: "menu", paused: true })
            }
          />
        }
      />
    </div>
  );
}

const AfterMissMoment: Moment = (props) =>
  props.view.phase.kind === "afterMiss" ? (
    <AfterMiss {...props} phase={props.view.phase} />
  ) : null;

export default AfterMissMoment;
