import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { CutInTabs } from "../../../components/CutInTab/CutInTab";
import { afterTurn } from "../../../components/CutInTab/order";
import { heldByHost } from "../../../engine/reduce";
import type { HostView, PlayerId } from "../../../engine/types";
import { useFit } from "../../../hooks/useFit";
import { useShortcuts, type Shortcuts } from "../../../hooks/useShortcuts";
import { t } from "../../../i18n";
import type { Dispatch } from "../../../storage/useGame";
import type { Moment, MomentProps } from "../../moment";
import { canUndo, undoKeys } from "../../undo";
import { isCovered } from "../covered";
import { useGuessLine } from "../guessLine";
import { SingleStage } from "../SingleScreen";

/** Q10: 4 to 9 in turn order. A seventh holder is click-only. */
const keys = ["4", "5", "6", "7", "8", "9"];

/** Over the stage, laid out like SingleScreen's Animations layer and fitted like Stage. Only the tabs take clicks. */
function TabLayer({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  useFit(box, canvas, 1920, 1080, "both");
  return (
    <div
      ref={box}
      // anim-letter hides it until a wrong letter passes the turn.
      data-part="cut-in"
      className="pointer-events-none absolute inset-x-0 top-0 bottom-22.5 z-10 flex items-center justify-center overflow-hidden"
    >
      <div ref={canvas} className="relative h-[1080px] w-[1920px] shrink-0">
        {children}
      </div>
    </div>
  );
}

/** single-screen "Começo da vez, com Fura-fila": a tab under each holder, greyed while paused (Q5). The turn draws it. */
export function CutInOffer({
  view,
  dispatch,
}: {
  view: HostView;
  dispatch: Dispatch;
}) {
  const covered = isCovered(view);
  const paused = view.pauseReasons.some((r) => heldByHost.includes(r));
  const holders =
    view.phase.kind === "turn" && view.turn && !covered
      ? afterTurn(view.players, view.turn.player, view.cutIn)
      : [];
  const cutIn = (player: PlayerId) =>
    dispatch({ type: "playCard", player, card: "cut-in" });

  const shortcuts: Shortcuts = {};
  if (!paused)
    holders.forEach((player, i) => {
      if (keys[i]) shortcuts[keys[i]] = () => cutIn(player);
    });
  useShortcuts(shortcuts);

  if (holders.length === 0) return null;
  return (
    <TabLayer>
      <CutInTabs
        players={view.players}
        current={view.turn?.player ?? null}
        tabs={holders.map((player, i) => ({ player, key: keys[i] }))}
        look={paused ? "paused" : "offer"}
        onCutIn={cutIn}
      />
    </TabLayer>
  );
}

/** single-screen-cut-in-typing: the Cut In player types the word. No cancel step: Desfazer takes the card back (Q3). */
const CutIn: Moment = (props) => {
  const { phase } = props.view;
  if (phase.kind !== "cutInGuess") return null;
  // Keyed, so typed letters never carry over.
  return <Guess key={phase.player} player={phase.player} {...props} />;
};

export default CutIn;

function Guess({
  view,
  dispatch,
  onCardClick,
  player,
}: MomentProps & { player: PlayerId }) {
  const [guess, setGuess] = useState("");
  const name = view.players.find((p) => p.id === player)?.name ?? "";
  const covered = isCovered(view);
  const line = useGuessLine({
    view,
    dispatch,
    guess,
    setGuess,
    text: t("wire-cut-in.isGuessing", { name }),
    onCheck: (filledGuess) =>
      dispatch({ type: "guessWord", guess: filledGuess, by: player }),
  });

  // The undo moment skips keys typed in an input, so the guess input's Ctrl Z
  // is caught here. Off the input, the undo moment takes it.
  const undoInInput = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.nativeEvent.isComposing) return;
    const combo =
      (e.ctrlKey ? "Ctrl+" : "") +
      (e.metaKey ? "Meta+" : "") +
      e.key.toUpperCase();
    if (
      e.altKey ||
      e.shiftKey ||
      e.repeat ||
      !(undoKeys as readonly string[]).includes(combo) ||
      !canUndo(view)
    )
      return;
    e.preventDefault();
    dispatch({ type: "undo" });
  };

  return (
    <>
      <SingleStage
        view={view}
        onCardClick={onCardClick}
        inert={covered}
        word={<div onKeyDownCapture={undoInInput}>{line.word}</div>}
        dimFooter
        onLetter={line.addLetter}
        controls={line.controls}
      />
      <TabLayer>
        <CutInTabs
          look="guessing"
          players={view.players}
          current={view.turn?.player ?? null}
          tabs={[{ player }]}
        />
      </TabLayer>
    </>
  );
}
