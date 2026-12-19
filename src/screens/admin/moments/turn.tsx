import { AdminTurn } from "../../../components/AdminTurn/AdminTurn";
import { getCard } from "../../../engine/cards";
import { heldByHost } from "../../../engine/reduce";
import { timeLeft } from "../../../engine/timer";
import { useNow } from "../../../hooks/useTicker";
import type { Moment } from "../../moment";
import { AdminCenter } from "../AdminScreen";
import { adminKeys } from "../shortcuts";

/** The host runs the turn: letters, Acertou and Errou, pass, pause and Jogar. */
const Turn: Moment = ({ view, dispatch }) => {
  const now = useNow();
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
  const paused = pauseReasons.includes("manual");
  const canCallLetters =
    maxWrongLetters === null || player.wrongLetters < maxWrongLetters;
  // As passTurn checks.
  const canPass =
    !turnTimer || timeLeft(turnTimer, now) === 0 || !canCallLetters;

  return (
    <AdminCenter>
      <AdminTurn
        playerName={player.name}
        turnTimer={turnTimer}
        now={now}
        paused={paused}
        locked={pauseReasons.some((r) => heldByHost.includes(r))}
        canPass={canPass}
        letters={view.letters}
        canCallLetters={canCallLetters}
        wordValue={view.wordValue}
        hand={player.hand}
        // Cards that need a choice get Jogar with their wire-* task.
        playable={view.playable.filter(
          (card) => getCard(card)?.needs === "nothing",
        )}
        shortcuts={adminKeys(view)}
        onPause={() =>
          dispatch({ type: "setPause", reason: "manual", paused: !paused })
        }
        onPass={() => dispatch({ type: "passTurn" })}
        onLetter={(letter) => dispatch({ type: "callLetter", letter })}
        onCorrect={() => dispatch({ type: "judgeGuess", correct: true })}
        onWrong={() => dispatch({ type: "judgeGuess", correct: false })}
        onPlay={(card) =>
          dispatch({ type: "playCard", player: player.id, card })
        }
        onOpenCard={(index) =>
          dispatch({
            type: "openCardDetails",
            details: { kind: "hand", owner: player.id, index },
          })
        }
      />
    </AdminCenter>
  );
};

export default Turn;
