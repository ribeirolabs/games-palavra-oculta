import { useState } from "react";

import type { HostAction } from "../../../components/HostControls/HostControls";
import { HostControls } from "../../../components/HostControls/HostControls";
import { fillGuess } from "../../../components/WordGuessInput/fillGuess";
import { WordGuessInput } from "../../../components/WordGuessInput/WordGuessInput";
import { heldByHost } from "../../../engine/reduce";
import { timeLeft } from "../../../engine/timer";
import type { HostView, Letter } from "../../../engine/types";
import { useShortcuts, type Shortcuts } from "../../../hooks/useShortcuts";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";
import { SingleStage } from "../SingleScreen";

/**
 * A single-fallbacks layer covers the stage: inert, no shortcuts. Kept in step
 * with that plan's layer table, and with the copy in the other moment (a moment
 * file may only export its component).
 */
function isCovered(view: HostView): boolean {
  return (
    view.cardDetails !== null ||
    view.pendingCards.length > 0 ||
    view.pauseReasons.includes("menu") ||
    view.pauseReasons.includes("peek")
  );
}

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
  const togglePause = () =>
    dispatch({ type: "setPause", reason: "manual", paused: !paused });
  const passTurn = () => dispatch({ type: "passTurn" });
  const startGuess = () => setGuess("");
  const submit = () => {
    if (guess === null || guess.length !== hidden) return;
    dispatch({ type: "guessWord", guess: fillGuess(view.tiles, guess) });
    setGuess(null);
  };
  const cancel = () => setGuess(null);
  const erase = () => setGuess((g) => g && g.slice(0, -1));
  const onMenu = () =>
    dispatch({ type: "setPause", reason: "menu", paused: true });

  const shortcuts: Shortcuts = {};
  if (!covered && guess !== null) {
    // For when a click on Apagar took the focus from the guess input.
    for (const letter of alphabet) {
      shortcuts[letter] = () =>
        setGuess((g) => (g !== null && g.length < hidden ? g + letter : g));
    }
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
  // Chips only: wire-card-play binds the digit keys and reads the panel.
  const cards: HostAction[] =
    playableSlots.length > 0
      ? [
          {
            label: t("ui-host-controls.cards"),
            keys: playableSlots.map(String),
            disabled: locked,
            onClick: () => setPanel("cardPlay"),
          },
        ]
      : [];
  const running: HostAction[] = [
    ...cards,
    {
      label: t(paused ? "ui-host-controls.resume" : "ui-host-controls.pause"),
      keys: [t("ui-host-controls.keySpace")],
      shortcut: "Space",
      onClick: togglePause,
    },
    passAction(),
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
        actions={[guessAction("accent"), passAction("danger")]}
        onMenu={onMenu}
      />
    );
  } else if (limited) {
    controls = (
      <HostControls
        lead={guessAction("outline")}
        status={{
          text: t("ui-host-controls.noLetters", { name }),
          detail: t("ui-host-controls.noLettersHint"),
        }}
        actions={running}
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

  return (
    <SingleStage
      view={view}
      onCardClick={onCardClick}
      inert={covered}
      word={
        guess === null ? undefined : (
          <WordGuessInput
            tiles={view.tiles}
            prizePosition={view.prizePosition}
            value={guess}
            onChange={setGuess}
            onSubmit={submit}
            onCancel={cancel}
          />
        )
      }
      dimFooter={guess !== null}
      onLetter={guess === null && canCall ? callLetter : undefined}
      controls={controls}
    />
  );
}
