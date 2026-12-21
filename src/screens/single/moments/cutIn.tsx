import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { slideOf } from "../../../animations/turn-slide.timing";
import { CutInTabs } from "../../../components/CutInTab/CutInTab";
import { heldByHost } from "../../../engine/reduce";
import type { HostView, PlayerId } from "../../../engine/types";
import { useFit } from "../../../hooks/useFit";
import { t } from "../../../i18n";
import { playClick } from "../../../sounds/click";
import type { Dispatch } from "../../../storage/useGame";
import type { Moment, MomentProps } from "../../moment";
import { canUndo, undoKeys } from "../../undo";
import { isCovered } from "../covered";
import { useGuessLine } from "../guessLine";
import { SingleStage } from "../SingleScreen";

/** Over the stage, laid out like SingleScreen's Animations layer and fitted like Stage. Only the tabs take clicks. */
function TabLayer({
  inert,
  children,
}: {
  inert?: boolean;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  useFit(box, canvas, 1920, 1080, "both");
  return (
    <div
      ref={box}
      // anim-letter hides it until the letter's result shows.
      data-part="cut-in"
      inert={inert}
      className="pointer-events-none absolute inset-x-0 top-0 bottom-22.5 z-10 flex items-center justify-center overflow-hidden"
    >
      <div ref={canvas} className="relative h-[1080px] w-[1920px] shrink-0">
        {children}
      </div>
    </div>
  );
}

/** pressure-anytime: Cut In and Pressure tabs under their holders, greyed while paused (Q5). Clicks only. The turn draws them. */
export function CutInOffer({
  view,
  dispatch,
}: {
  view: HostView;
  dispatch: Dispatch;
}) {
  // The engine offers nothing while a card is open: the tabs from just before
  // stay under it.
  const [before, setBefore] = useState(view);
  const open = view.cardDetails !== null;
  if (!open && before !== view) setBefore(view);
  const { cutIn, pressure } = open ? before : view;
  if (
    isCovered({ ...view, cardDetails: null }) ||
    cutIn.length + pressure.length === 0
  )
    return null;
  const paused = view.pauseReasons.some((r) => heldByHost.includes(r));
  return (
    <TabLayer inert={open}>
      <CutInTabs
        players={view.players}
        current={view.turn?.player ?? null}
        slide={slideOf(view)}
        cutIn={cutIn}
        pressure={pressure}
        look={paused ? "paused" : "offer"}
        onPlay={(player, card) => dispatch({ type: "playCard", player, card })}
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
    playClick();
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
          slide={slideOf(view)}
          cutIn={[player]}
        />
      </TabLayer>
    </>
  );
}
