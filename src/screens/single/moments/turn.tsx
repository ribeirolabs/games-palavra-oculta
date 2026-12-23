import { useEffect, useState } from "react";

import type { Letter } from "../../../engine/types";
import { useShortcuts, type Shortcuts } from "../../../hooks/useShortcuts";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";
import { isCovered } from "../covered";
import { useHeldCard } from "../heldCard";
import { useGuessLine } from "../guessLine";
import { SingleStage } from "../SingleScreen";
import { TurnControls } from "../TurnControls";
import { togglePause, turnState } from "../turnState";
import { CutInOffer } from "./cutIn";

const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("") as Letter[];

/** The current player's turn: letters, the typed word guess, pause and pass. */
const Turn: Moment = (props) => {
  const { view } = props;
  if (view.phase.kind !== "turn" || !view.turn) return null;
  // Keyed, so a typed guess never carries over to the next turn.
  return (
    <TurnMoment key={`${view.roundNumber}:${view.turn.player}`} {...props} />
  );
};

export default Turn;

function TurnMoment({ view, dispatch, setPanel, onCardClick }: MomentProps) {
  const now = useNow();
  const [guess, setGuess] = useState<string | null>(null);
  const player = view.players.find((p) => p.id === view.turn?.player);
  const name = player?.name ?? "";
  const held = useHeldCard(view, dispatch);
  const covered = isCovered(view);
  const { locked, paused, canPass, canCall } = turnState(view, now);
  const hidden = view.tiles.filter((tile) => tile === null).length;

  // An undo under the host's pause can hide tiles again: the typed letters no
  // longer match them, so the guess closes.
  const [hiddenBefore, setHiddenBefore] = useState(hidden);
  if (hidden !== hiddenBefore) {
    setHiddenBefore(hidden);
    setGuess(null);
  }

  // The host's pause keeps an open guess, but stops the typing.
  const typing = guess !== null && !paused;
  // While typing, Ctrl Z is never the game's, even off the input.
  useEffect(() => {
    if (!typing) return;
    setPanel("guess");
    return () => setPanel(null);
  }, [typing, setPanel]);

  const callLetter = (letter: Letter) =>
    dispatch({ type: "callLetter", letter });
  const passTurn = () => dispatch({ type: "passTurn" });
  const startGuess = () => setGuess("");
  // The first card that can be played now; a click in the footer opens the others.
  const openCards = () => {
    const index = player?.hand.findIndex(
      (card) => !card.faceDown && view.playable.includes(card.card),
    );
    if (player && index !== undefined && index >= 0)
      onCardClick?.(player.id, index);
  };
  const line = useGuessLine({
    view,
    dispatch,
    guess,
    setGuess,
    text: t("ui-host-controls.guessing", { name }),
    onCheck: (filledGuess) => {
      dispatch({ type: "guessWord", guess: filledGuess });
      setGuess(null);
    },
    onCancel: () => setGuess(null),
  });

  const shortcuts: Shortcuts = {};
  if (!covered && guess === null) {
    if (canCall) {
      for (const letter of alphabet) {
        if (view.letters[letter] === "unused")
          shortcuts[letter] = () => callLetter(letter);
      }
    }
    shortcuts.Space = () => togglePause(view, dispatch);
    if (canPass) shortcuts["Shift+ArrowRight"] = passTurn;
    if (!locked) shortcuts.Enter = startGuess;
  }
  useShortcuts(shortcuts);

  const stage = (
    <SingleStage
      view={view}
      onCardClick={onCardClick}
      inert={held ? held.inert : covered}
      overlay={held?.overlay}
      word={line.word}
      dimFooter={guess !== null}
      // Never a call while a guess is open, even when it takes no more letters.
      onLetter={
        guess !== null
          ? line.addLetter
          : canCall && !held
            ? callLetter
            : undefined
      }
      lettersOff={guess === null && !canCall}
      controls={
        held?.controls ??
        line.controls ?? (
          <TurnControls
            view={view}
            now={now}
            dispatch={dispatch}
            onGuess={startGuess}
            onCards={openCards}
          />
        )
      }
    />
  );
  // Q4: the offer closes while the turn player types her own word guess.
  return (
    <>
      {stage}
      {guess === null && !held && (
        <CutInOffer view={view} dispatch={dispatch} />
      )}
    </>
  );
}
