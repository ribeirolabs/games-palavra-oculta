import { Children, type ReactNode } from "react";

import type { PublicPlayer, PublicTimer } from "../../engine/types";
import { t } from "../../i18n";
import { Card } from "../Card/Card";
import { CardArt } from "../CardArt/CardArt";
import { placeAt, waitingCard, type HandPlace } from "../StageFooter/wells";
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
  /** When given, every card in the panel opens its details. */
  onCardClick?: (place: HandPlace) => void;
}

type Slots = ReturnType<typeof panel>;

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
  const s = panel({
    layout,
    current,
    out: player.out,
    answering: admin && answering,
    guessing: admin && guessing,
    dense,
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
    <div className={s.root()}>
      <div className={s.header()}>
        <div className={s.title()}>
          <Marks player={player} s={s} />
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

function Marks({ player, s }: { player: PublicPlayer; s: Slots }) {
  return (
    <>
      {player.cursed && (
        <span
          role="img"
          aria-label={t("i18n-cards.curse.name")}
          className="flex flex-none"
        >
          <CardArt card="curse" className={s.curse()} />
        </span>
      )}
      {player.blocked && (
        <span
          role="img"
          aria-label={t("i18n-cards.block.name")}
          className="flex flex-none"
        >
          <CardArt card="block" className={s.block()} />
        </span>
      )}
    </>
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
  onCardClick?: (place: HandPlace) => void;
}) {
  return (
    // AnimationQueue finds it to hide cards whose reveal is still to come.
    <div data-hand={player.id} className={s.well()}>
      {[0, 1, 2].map((i) => {
        const place = placeAt(i, player.waitingDouble);
        const card = place === "waiting" ? waitingCard : player.hand[place];
        return card ? (
          <Card
            key={i}
            card={card}
            size={size}
            disabled={player.out}
            onClick={onCardClick && (() => onCardClick(place))}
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
