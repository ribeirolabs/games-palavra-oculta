import { Children, type ReactNode } from "react";

import { config } from "../../engine/config";
import { timeLeft } from "../../engine/timer";
import type { PublicPlayer, PublicTimer } from "../../engine/types";
import { t } from "../../i18n";
import { Card } from "../Card/Card";
import { CardArt } from "../CardArt/CardArt";
import { marksOf } from "../marks";
import { TurnTimer } from "../TurnTimer/TurnTimer";
import { GuessIcon, LetterIcon } from "./icons";
import { panel } from "./variants";

export interface PlayerPanelProps {
  player: PublicPlayer;
  layout: "tv" | "admin";
  /** From PublicView.turn and nextPlayer. */
  role?: "current" | "next";
  /** Settings.maxWrongLetters; null hides the wrong-letter counter. */
  maxWrongLetters: number | null;
  /** TV current panel only. */
  turnTimer?: PublicTimer | null;
  now?: number;
  /** A StreakTray, or nothing. */
  streak?: ReactNode;
  /** Admin only: replaces the role label in a moment, e.g. "Pulou", "Comprou, −2". */
  note?: string;
  /** Admin only: this player is choosing a defense ("Responde agora"). */
  answering?: boolean;
  /** Admin only: this player is guessing with Cut In; the text comes from `note`. */
  guessing?: boolean;
  /** Admin only: shorter in a window up to 860 px high, for seven or more players. */
  dense?: boolean;
  /** When given, every card in the panel opens its details. A played Double isn't one: it left the hand. */
  onCardClick?: (index: number) => void;
}

type Slots = ReturnType<typeof panel>;
type MarkCard = ReturnType<typeof marksOf>[number];

/** A player's score, cards, counters and marks, on the TV or in the admin's list. */
export function PlayerPanel({
  player,
  layout,
  role,
  maxWrongLetters,
  turnTimer,
  now,
  streak,
  note,
  answering = false,
  guessing = false,
  dense = false,
  onCardClick,
}: PlayerPanelProps) {
  const admin = layout === "admin";
  const current = role === "current";
  const marks = marksOf(player);
  const s = panel({
    layout,
    current,
    out: player.out,
    answering: admin && answering,
    guessing: admin && guessing,
    dense,
    many: marks.length > 2,
  });
  const { letters, guesses } = counters(player, maxWrongLetters, s);
  const gain = current && player.roundPoints > 0 && (
    <div
      role="img"
      aria-label={t("ui-player-panel.roundPoints", { n: player.roundPoints })}
      className={s.gain()}
    >
      +{player.roundPoints}
    </div>
  );

  return (
    <div {...(!admin && current && hurry(turnTimer, now))} className={s.root()}>
      <div className={s.header()}>
        <div className={s.title()}>
          <Marks cards={marks} s={s} />
          {admin ? (
            <div data-cut className={s.who()}>
              <div title={player.name} className={s.name()}>
                {player.name}
              </div>
              <div className={s.label()}>
                {note ?? label(role, player, answering)}
              </div>
            </div>
          ) : (
            <div className={s.name()}>{player.name}</div>
          )}
        </div>
        <div className={s.points()}>
          {admin && gain}
          <div className={s.score()}>{player.score}</div>
          {!admin && gain}
        </div>
      </div>
      <div aria-hidden="true" className={s.line()} />
      {admin ? (
        // The admin row always shows the hand, the current player's too.
        <div className={s.body()}>
          <Hand player={player} s={s} size="row" onCardClick={onCardClick} />
          {streak}
          <div className={s.counters()}>
            {letters}
            {guesses}
          </div>
        </div>
      ) : current ? (
        // The current player's hand is in the stage footer (tv-round).
        <div className={s.body()}>
          <div>{letters}</div>
          {streak}
          <div className="justify-self-end">{guesses}</div>
        </div>
      ) : (
        <div className={s.body()}>
          <Hand player={player} s={s} size="mini" onCardClick={onCardClick} />
          <div className="flex min-w-0 flex-1">
            <div className={s.counters()}>
              {letters}
              {guesses}
            </div>
          </div>
        </div>
      )}
      {!admin && current && turnTimer && now !== undefined && (
        <div className="absolute inset-x-0 bottom-0">
          <TurnTimer timer={turnTimer} now={now} />
        </div>
      )}
    </div>
  );
}

/**
 * The TV's row of panels, shrunk to fit the 1720 px between the stage's margins:
 * five panels (one current) fill it exactly, as in tv-round.
 */
export function PlayerRow({ children }: { children: ReactNode }) {
  const count = Children.count(children);
  const zoom = Math.min(1, 1720 / (440 + 320 * (count - 1)));
  return (
    <div data-part="players" className="flex items-start" style={{ zoom }}>
      {children}
    </div>
  );
}

/** EXPERIMENT: idle.css shakes the panel on every second of the timer's warning, harder at the end. */
function hurry(timer: PublicTimer | null | undefined, now?: number) {
  if (!timer || timer.endsAt === null || now === undefined) return undefined;
  const seconds = Math.ceil(timeLeft(timer, now) / 1000);
  if (seconds < 1 || seconds > config.timerWarningSeconds) return undefined;
  return {
    // The two are the same shake: changing its name plays it again
    "data-hurry": seconds % 2 ? "odd" : "even",
    "data-last-seconds": seconds <= 3 || undefined,
  };
}

function label(
  role: PlayerPanelProps["role"],
  player: PublicPlayer,
  answering: boolean,
) {
  if (answering) return t("ui-player-panel.answering");
  if (role === "current") return t("ui-player-panel.current");
  if (role === "next") return t("ui-player-panel.next");
  return player.out ? t("ui-player-panel.out") : null;
}

function Marks({ cards, s }: { cards: MarkCard[]; s: Slots }) {
  if (cards.length === 0) return null;
  return (
    <div className={s.marks()}>
      {cards.map((card) => (
        <span
          key={card}
          role="img"
          aria-label={t(`i18n-cards.${card}.name`)}
          className="flex flex-none"
        >
          <CardArt card={card} className={s[card]()} />
        </span>
      ))}
    </div>
  );
}

function Hand({
  player,
  s,
  size,
  onCardClick,
}: {
  player: PublicPlayer;
  s: Slots;
  size: "mini" | "row";
  onCardClick?: (index: number) => void;
}) {
  return (
    // AnimationQueue finds it to hide cards whose reveal is still to come.
    <div data-hand={player.id} className={s.well()}>
      {[0, 1, 2].map((i) => {
        const card = player.hand[i];
        return card ? (
          <Card
            key={i}
            card={card}
            size={size}
            disabled={player.out}
            // EXPERIMENT: idle.css moves them; a player out of the round stays still
            className={size === "mini" && !player.out ? "idle-mini" : undefined}
            onClick={onCardClick && (() => onCardClick(i))}
          />
        ) : (
          <div key={i} aria-hidden="true" className={s.empty()} />
        );
      })}
    </div>
  );
}

function counters(
  player: PublicPlayer,
  maxWrongLetters: number | null,
  s: Slots,
) {
  return {
    letters: maxWrongLetters !== null && (
      <Counter
        kind="wrongLetters"
        used={player.wrongLetters}
        max={maxWrongLetters}
        s={s}
      >
        <div className={s.letterBox()}>
          <LetterIcon className={s.letterIcon()} />
        </div>
      </Counter>
    ),
    guesses: (
      <Counter
        kind="guesses"
        used={player.wrongGuesses}
        max={player.maxWrongGuesses}
        s={s}
      >
        <GuessIcon className={s.guessIcon()} />
      </Counter>
    ),
  };
}

/** Shows what is left, never below 0. */
function Counter({
  kind,
  used,
  max,
  s,
  children,
}: {
  kind: "wrongLetters" | "guesses";
  used: number;
  max: number;
  s: Slots;
  children: ReactNode;
}) {
  const left = Math.max(0, max - used);
  return (
    <div
      role="img"
      aria-label={t(`ui-player-panel.${kind}`, { left, max })}
      className={s.counter()}
    >
      {children}
      <span className={s.count()}>{left}</span>
    </div>
  );
}
