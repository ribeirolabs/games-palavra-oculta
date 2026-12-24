import { useState } from "react";

import { selfPlay } from "../../../animations/self-play";
import { useUndone } from "../../../animations/undone-play";
import { riseIn } from "../../../components/AdminMoment/variants";
import { AdminTurn } from "../../../components/AdminTurn/AdminTurn";
import { waitingOf } from "../../../components/StageFooter/wells";
import { valueIconsOf } from "../../../components/ValueIcons/icons";
import { letterWorth } from "../../../engine/letterWorth";
import { heldByHost } from "../../../engine/reduce";
import { timeLeft } from "../../../engine/timer";
import { useNow } from "../../../hooks/useTicker";
import { handDetails, typedGuess, type Moment } from "../../moment";
import { adminKeys } from "../shortcuts";

/** The host runs the turn: letters, Acertou and Errou or a typed guess, pass, pause and Jogar. */
const Turn: Moment = ({ view, dispatch, typing }) => {
  const now = useNow();
  // The letters a card has just removed. As in AnimationQueue, events seen on
  // mount are done, and an empty list (after an undo) resets the ids seen.
  const [seen, setSeen] = useState(() =>
    Math.max(0, ...view.events.map((event) => event.id)),
  );
  if (view.events.length === 0 && seen !== 0) setSeen(0);
  const highlight = view.events.flatMap((event) =>
    event.kind === "lettersRemoved" && event.id > seen ? event.letters : [],
  );
  // The controls rise in as Second Chance keeps the turn, not on an undo.
  const { scene } = useUndone(view, selfPlay);
  const kept = scene?.card === "second-chance";

  const { turn, turnTimer, pauseReasons } = view;
  const player = view.players.find((p) => p.id === turn?.player);
  if (
    view.phase.kind !== "turn" ||
    !turn ||
    !player ||
    view.cardDetails !== null ||
    view.pendingCards.length > 0
  )
    return null;

  const { maxWrongLetters } = view.settings;
  const open = typing?.open;
  const paused = pauseReasons.includes("manual");
  const canCallLetters =
    maxWrongLetters === null || player.wrongLetters < maxWrongLetters;
  // As passTurn checks.
  const canPass =
    !turnTimer || timeLeft(turnTimer, now) === 0 || !canCallLetters;

  return (
    <AdminTurn
      className={kept ? riseIn : undefined}
      playerName={player.name}
      turnTimer={turnTimer}
      now={now}
      paused={paused}
      locked={pauseReasons.some((r) => heldByHost.includes(r))}
      canPass={canPass}
      letters={view.letters}
      highlight={highlight}
      canCallLetters={canCallLetters}
      letterWorth={letterWorth(view)}
      wordValue={view.wordValue}
      icons={valueIconsOf(view)}
      hand={player.hand}
      waiting={waitingOf(player)}
      playable={view.playable}
      closedReason={view.allOrNothingClosed}
      shortcuts={adminKeys(view, open !== undefined)}
      onPause={() =>
        dispatch({ type: "setPause", reason: "manual", paused: !paused })
      }
      onPass={() => dispatch({ type: "passTurn" })}
      onLetter={(letter) => dispatch({ type: "callLetter", letter })}
      onCorrect={() => dispatch({ type: "judgeGuess", correct: true })}
      onWrong={() => dispatch({ type: "judgeGuess", correct: false })}
      onType={() => typing?.start()}
      typing={
        typing &&
        open && { ...typedGuess(typing, open), onLetter: open.addLetter }
      }
      onPlay={(card) => dispatch({ type: "playCard", player: player.id, card })}
      onOpenCard={(place) =>
        dispatch({
          type: "openCardDetails",
          details: handDetails(player.id, place),
        })
      }
    />
  );
};

export default Turn;
