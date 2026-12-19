import { useEffect, useRef, useState } from "react";

import type { HostAction } from "../../../components/HostControls/HostControls";
import { HostControls } from "../../../components/HostControls/HostControls";
import { fillGuess } from "../../../components/WordGuessInput/fillGuess";
import { WordGuessInput } from "../../../components/WordGuessInput/WordGuessInput";
import { heldByHost } from "../../../engine/reduce";
import { timeLeft } from "../../../engine/timer";
import type { Letter } from "../../../engine/types";
import { useShortcuts, type Shortcuts } from "../../../hooks/useShortcuts";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";
import { canUndo, undoAria, undoDetail } from "../../undo";
import { isCovered } from "../covered";
import { SingleStage } from "../SingleScreen";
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
  // Derived from the view to match what the engine accepts, never a rule of its own.
  const locked = view.pauseReasons.some((r) => heldByHost.includes(r));
  const paused = view.pauseReasons.includes("manual");
  const atZero = !view.turnTimer || timeLeft(view.turnTimer, now) === 0;
  const max = view.settings.maxWrongLetters;
  const limited = max !== null && (player?.wrongLetters ?? 0) >= max;
  const canPass = !locked && (atZero || limited);
  const canCall = !locked && !limited;
  const playableSlots = (player?.hand ?? []).flatMap((held, i) =>
    !held.faceDown && view.playable.includes(held.card) ? [i + 1] : [],
  );
  const hidden = view.tiles.filter((tile) => tile === null).length;

  const callLetter = (letter: Letter) =>
    dispatch({ type: "callLetter", letter });
  const togglePause = () => {
    dispatch({ type: "setPause", reason: "manual", paused: !paused });
    // A focused button now takes Enter and Space: leave them to the shortcuts.
    if (document.activeElement instanceof HTMLButtonElement)
      document.activeElement.blur();
  };
  const passTurn = () => dispatch({ type: "passTurn" });
  const startGuess = () => setGuess("");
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
    shortcuts.Space = togglePause;
    if (canPass) shortcuts["Shift+ArrowRight"] = passTurn;
    if (!locked) shortcuts.Enter = startGuess;
  }
  useShortcuts(shortcuts);

  const guessAction = (tone: HostAction["tone"]): HostAction => ({
    label: t("ui-host-controls.guessWord"),
    keys: [t("ui-host-controls.keyEnter")],
    shortcut: "Enter",
    tone,
    disabled: locked,
    onClick: startGuess,
  });
  const passAction = (tone?: HostAction["tone"]): HostAction => ({
    label: t("ui-host-controls.passTurn"),
    keys: [t("ui-host-controls.keyPass")],
    shortcut: "Shift+ArrowRight",
    tone,
    disabled: !canPass,
    onClick: passTurn,
  });
  // wire-card-play adds the digit chips with their keys and reads the panel.
  const cards: HostAction[] =
    playableSlots.length > 0
      ? [
          {
            label: t("ui-host-controls.cards"),
            disabled: locked,
            onClick: () => setPanel("cardPlay"),
          },
        ]
      : [];
  // Its keys are the undo moment's.
  const what = undoDetail(view);
  const undoAction: HostAction = {
    label: what ? t("wire-undo.undoWhat", { what }) : t("wire-undo.undo"),
    shortLabel: what ? t("wire-undo.undo") : undefined,
    keys: [t("ui-host-controls.keyUndo")],
    shortcut: undoAria,
    icon: (
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">
        <path
          d="M9 3L3 9l6 6M4 9h10a6 6 0 0 1 0 12H8"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
        />
      </svg>
    ),
    disabled: !canUndo(view),
    onClick: () => {
      dispatch({ type: "undo" });
      // A focused Desfazer would take the next Space or Enter as another undo.
      if (document.activeElement instanceof HTMLButtonElement)
        document.activeElement.blur();
    },
  };
  const running: HostAction[] = [
    ...cards,
    {
      label: t(paused ? "ui-host-controls.resume" : "ui-host-controls.pause"),
      keys: [t("ui-host-controls.keySpace")],
      shortcut: "Space",
      onClick: togglePause,
    },
    passAction(),
    undoAction,
  ];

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
  } else if (paused) {
    controls = (
      <HostControls
        lead={guessAction("outline")}
        status={{ text: t("ui-host-controls.paused"), tone: "quiet" }}
        actions={running}
        onMenu={onMenu}
      />
    );
  } else if (atZero) {
    controls = (
      <HostControls
        tone="danger"
        status={{
          text: t("ui-host-controls.timeUp", { name }),
          tone: "danger",
        }}
        actions={[guessAction("accent"), passAction("danger"), undoAction]}
        onMenu={onMenu}
      />
    );
  } else if (limited) {
    controls = (
      <HostControls
        // The stage lights the player's panel, so the line names no one.
        status={{ text: t("ui-host-controls.noLetters") }}
        actions={[guessAction("outline"), ...running]}
        onMenu={onMenu}
      />
    );
  } else {
    controls = (
      <HostControls
        lead={guessAction("outline")}
        actions={running}
        onMenu={onMenu}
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
