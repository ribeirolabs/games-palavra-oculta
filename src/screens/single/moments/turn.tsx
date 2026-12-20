import { useEffect, useRef, useState } from "react";

import { HostControls } from "../../../components/HostControls/HostControls";
import { fillGuess } from "../../../components/WordGuessInput/fillGuess";
import { WordGuessInput } from "../../../components/WordGuessInput/WordGuessInput";
import type { Letter } from "../../../engine/types";
import { useShortcuts, type Shortcuts } from "../../../hooks/useShortcuts";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";
import { isCovered } from "../covered";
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
  // While a guess is open, Ctrl Z is never the game's, even off the input.
  const guessing = guess !== null;
  useEffect(() => {
    if (!guessing) return;
    setPanel("guess");
    return () => setPanel(null);
  }, [guessing, setPanel]);

  const player = view.players.find((p) => p.id === view.turn?.player);
  const name = player?.name ?? "";
  const covered = isCovered(view);
  const { locked, canPass, canCall } = turnState(view, now);
  const hidden = view.tiles.filter((tile) => tile === null).length;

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
  const submit = () => {
    if (guess === null || guess.length !== hidden) return;
    dispatch({ type: "guessWord", guess: fillGuess(view.tiles, guess) });
    setGuess(null);
  };
  const cancel = () => setGuess(null);
  const guessBox = useRef<HTMLDivElement>(null);
  // Back to the input, so Enter checks the guess instead of pressing the clicked button.
  const focusInput = () => guessBox.current?.querySelector("input")?.focus();
  const addLetter = (letter: Letter) => {
    setGuess((g) => (g !== null && g.length < hidden ? g + letter : g));
    focusInput();
  };
  const erase = () => {
    setGuess((g) => g && g.slice(0, -1));
    focusInput();
  };
  const onMenu = () =>
    dispatch({ type: "setPause", reason: "menu", paused: true });

  const shortcuts: Shortcuts = {};
  if (!covered && guess !== null) {
    // For when a click elsewhere took the focus from the guess input.
    for (const letter of alphabet) shortcuts[letter] = () => addLetter(letter);
    shortcuts.Backspace = erase;
    shortcuts.Enter = submit;
    shortcuts.Escape = cancel;
  } else if (!covered) {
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

  let controls;
  if (guess !== null) {
    const left = hidden - guess.length;
    controls = (
      <HostControls
        tone="gold"
        status={{
          text: t("ui-host-controls.guessing", { name }),
          detail:
            left === 0
              ? t("ui-host-controls.ready")
              : left === 1
                ? t("ui-host-controls.oneLetterLeft")
                : t("ui-host-controls.lettersLeft", { n: left }),
          detailTone: left === 0 ? "gold" : "plain",
        }}
        actions={[
          {
            label: t("ui-host-controls.check"),
            keys: [t("ui-host-controls.keyEnter")],
            shortcut: "Enter",
            tone: left === 0 ? "gold" : "outline",
            disabled: left !== 0,
            onClick: submit,
          },
          {
            label: t("ui-host-controls.erase"),
            keys: [t("ui-host-controls.keyErase")],
            shortcut: "Backspace",
            onClick: erase,
          },
          {
            label: t("ui-host-controls.cancel"),
            keys: [t("ui-host-controls.keyEsc")],
            shortcut: "Escape",
            onClick: cancel,
          },
        ]}
        onMenu={onMenu}
      />
    );
  } else {
    controls = (
      <TurnControls
        view={view}
        now={now}
        dispatch={dispatch}
        onGuess={startGuess}
        onCards={openCards}
      />
    );
  }

  const stage = (
    <SingleStage
      view={view}
      onCardClick={onCardClick}
      inert={covered}
      word={
        guess === null ? undefined : (
          <div ref={guessBox}>
            <WordGuessInput
              tiles={view.tiles}
              prizePosition={view.prizePosition}
              value={guess}
              onChange={setGuess}
              onSubmit={submit}
              onCancel={cancel}
            />
          </div>
        )
      }
      dimFooter={guess !== null}
      onLetter={guess !== null ? addLetter : canCall ? callLetter : undefined}
      controls={controls}
    />
  );
  // Q4: the offer closes while the turn player types her own word guess.
  return (
    <>
      {stage}
      {guess === null && <CutInOffer view={view} dispatch={dispatch} />}
    </>
  );
}
