import { useId } from "react";

import { config } from "../../engine/config";
import { timeLeft } from "../../engine/timer";
import type {
  CardId,
  HostView,
  Letter,
  LetterState,
  PublicCard,
  PublicTimer,
} from "../../engine/types";
import { t } from "../../i18n";
import { AdminMoment, NamedText } from "../AdminMoment/AdminMoment";
import { adminButton, keyChip } from "../AdminMoment/variants";
import { Alphabet } from "../Alphabet/Alphabet";
import { Card } from "../Card/Card";
import { DoubleBadge } from "../DoubleBadge/DoubleBadge";
import { lettersLeft } from "../HostControls/lettersLeft";
import { fadeOff } from "../HostControls/variants";
import {
  betCard,
  placeAt,
  placesOf,
  waitingCard,
  type HandPlace,
  type Waiting,
} from "../StageFooter/wells";
import { BET_TIMES, type ValueIcon } from "../ValueIcons/icons";
import { ValueIcons } from "../ValueIcons/ValueIcons";
import { ClosedReason } from "./ClosedReason";
import { TypedGuess, type TypedGuessProps } from "./TypedGuess";
import { turnBody } from "./variants";

export interface AdminTurnProps {
  playerName: string;
  /** `view.turnTimer`; no ring when null. */
  turnTimer: PublicTimer | null;
  now: number;
  /** The host's own pause is on: the button reads "Continuar". */
  paused: boolean;
  /** Pause, menu or peek: player actions are refused (rules.md, Turns). `screen-admin` sets it from `heldByHost`. */
  locked: boolean;
  /** Timer at zero or the player at the letter limit (rules.md, Turns). Passar a vez is disabled otherwise. */
  canPass: boolean;
  /** `view.letters`. */
  letters: Record<Letter, LetterState>;
  /** The letters a card has just removed. */
  highlight?: readonly Letter[];
  /** False once the player reached the wrong-letter limit. */
  canCallLetters: boolean;
  /** `letterWorth(view)`, for "Letra vale"; hidden when undefined. */
  letterWorth: number | undefined;
  /** `view.wordValue`, for "Vale 8". */
  wordValue: number;
  /** `valueIconsOf(view)`: the played cards, at its right. */
  icons: ValueIcon[];
  /** The current player's hand, masked by the view. */
  hand: PublicCard[];
  /** Their played cards, until the turn ends. */
  waiting: Waiting;
  /** `HostView.playable`. */
  playable: CardId[];
  /** `HostView.allOrNothingClosed`, shown under a held Tudo ou nada. */
  closedReason?: HostView["allOrNothingClosed"];
  onPause: () => void;
  onPass: () => void;
  onLetter: (letter: Letter) => void;
  onCorrect: () => void;
  onWrong: () => void;
  /** Digitar a palavra: the host types the guess on the word. */
  onType: () => void;
  /** While the guess is typed: the letters fill it, and everything else the player could do is closed. */
  typing?: TypedGuessProps & {
    /** Undefined when it takes no letter: stopped, or full. */
    onLetter?: (letter: Letter) => void;
  };
  onPlay: (card: CardId) => void;
  /** Open a card's details, which the TV mirrors. */
  onOpenCard: (place: HandPlace) => void;
  /** Combos the caller binds; in v1 only `Space` has a chip. */
  shortcuts?: readonly string[];
  /** For its `AdminMoment`: `riseIn` as Second Chance keeps the turn. */
  className?: string;
}

const s = turnBody();

function Icon({ d, stroke }: { d: string; stroke?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      {...(stroke
        ? { fill: "none", stroke: "currentColor", strokeWidth: 4 }
        : { fill: "currentColor" })}
    >
      <path d={d} />
    </svg>
  );
}

const legend = [
  ["correct", "legendCorrect"],
  ["wrong", "legendWrong"],
  ["banned", "legendBanned"],
] as const;

export function AdminTurn({
  playerName,
  turnTimer,
  now,
  paused,
  locked,
  canPass,
  letters,
  highlight,
  canCallLetters,
  letterWorth,
  wordValue,
  icons,
  hand,
  waiting,
  playable,
  closedReason = null,
  onPause,
  onPass,
  onLetter,
  onCorrect,
  onWrong,
  onType,
  typing,
  onPlay,
  onOpenCard,
  shortcuts = [],
  className,
}: AdminTurnProps) {
  const reasonId = useId();
  const space = shortcuts.includes("Space");
  const late = turnTimer !== null && timeLeft(turnTimer, now) === 0;
  const passOff = !canPass || typing !== undefined;
  const named = (key: "turnOf" | "whatDid" | "noCards" | "guessing") => (
    <NamedText
      text={
        key === "guessing"
          ? t("ui-host-controls.guessing")
          : t(`ui-admin-turn-controls.${key}`)
      }
      name={playerName}
      oneLine={key !== "turnOf"}
    />
  );

  const places = placesOf(hand.length, waiting);
  const { double, bet } = waiting;
  const betClosed = !!bet?.closed;
  /** The waiting cards' last place; -1 with none. */
  const last = Math.max(double?.slot ?? -1, bet?.slot ?? -1);
  const anyWaiting = last >= 0;

  return (
    <AdminMoment
      className={className}
      timer={turnTimer}
      now={now}
      warnSeconds={config.timerWarningSeconds}
      title={named("turnOf")}
      subtitle={
        late
          ? t("ui-admin-turn-controls.timeUp")
          : named(typing ? "guessing" : "whatDid")
      }
      late={late}
      actions={
        <>
          <button
            type="button"
            aria-keyshortcuts={space ? "Space" : undefined}
            onClick={onPause}
            className={adminButton()}
          >
            <Icon
              d={paused ? "M7 4l13 8-13 8z" : "M6 4h4v16H6zM14 4h4v16h-4z"}
            />
            <span>
              {t(`ui-admin-turn-controls.${paused ? "resume" : "pause"}`)}
            </span>
            {space && (
              <span aria-hidden="true" className={keyChip}>
                {t("ui-admin-turn-controls.keySpace")}
              </span>
            )}
          </button>
          <button
            type="button"
            disabled={passOff}
            onClick={onPass}
            className={adminButton({
              tone: late ? "danger" : "plain",
              disabled: passOff,
            })}
          >
            <Icon d="M4 4l10 8-10 8zM16 4h4v16h-4z" />
            <span>{t("ui-admin-turn-controls.pass")}</span>
          </button>
        </>
      }
    >
      <div className={s.columns()}>
        <div>
          <div className={s.sectionHead()}>
            <div className={s.sectionTitle()}>
              {t(
                typing ? "ui-alphabet.group" : "ui-admin-turn-controls.letters",
              )}
            </div>
            {letterWorth !== undefined && (
              <div className={s.letterWorth()}>
                {t("ui-double-waiting.letterWorth")}
                <DoubleBadge times={letterWorth} size="panel" />
              </div>
            )}
            <div className={s.legend()}>
              {legend.map(([swatch, label]) => (
                <div key={swatch} className="flex items-center gap-[5px]">
                  <span className={s.swatch({ swatch })} />
                  {t(`ui-admin-turn-controls.${label}`)}
                </div>
              ))}
            </div>
          </div>
          <Alphabet
            letters={letters}
            size="admin"
            highlight={highlight}
            guess={typing !== undefined}
            onLetter={typing ? typing.onLetter : onLetter}
            off={typing ? typing.stopped : !canCallLetters || locked}
          />
        </div>

        <div className={s.side()}>
          <div>
            <div className={s.sectionHead()}>
              <div className={s.sectionTitle()}>
                {typing
                  ? lettersLeft(typing.left)
                  : t("ui-admin-turn-controls.guess")}
              </div>
              <div className={s.worth()}>
                {t("ui-admin-turn-controls.worth", { n: wordValue })}
                {icons.length > 0 && (
                  <ValueIcons icons={icons} size="panel" onClick={onOpenCard} />
                )}
              </div>
            </div>
            {typing ? (
              <TypedGuess {...typing} />
            ) : (
              <div className={s.guess()}>
                {(
                  [
                    ["correct", "correct", "M4 13l5 5L20 6", onCorrect],
                    ["wrong", "danger", "M5 5l14 14M19 5L5 19", onWrong],
                  ] as const
                ).map(([label, tone, d, onClick]) => (
                  <button
                    key={label}
                    type="button"
                    disabled={locked}
                    onClick={onClick}
                    className={adminButton({
                      size: "lg",
                      tone,
                      disabled: locked,
                    })}
                  >
                    <Icon d={d} stroke />
                    <span>{t(`ui-admin-turn-controls.${label}`)}</span>
                  </button>
                ))}
                <button
                  type="button"
                  disabled={locked}
                  onClick={onType}
                  className={adminButton({
                    disabled: locked,
                    className: "col-span-full",
                  })}
                >
                  {t("ui-admin-turn-controls.type")}
                </button>
              </div>
            )}
          </div>

          <div>
            <div className={s.sectionHead()}>
              <div className={s.sectionTitle()}>
                {t("ui-admin-turn-controls.cards")}
              </div>
            </div>
            {hand.length === 0 && !anyWaiting ? (
              <div className={s.noCards()}>{named("noCards")}</div>
            ) : (
              <>
                <div className={s.hand({ raised: anyWaiting, places })}>
                  {Array.from({ length: places }, (_, i) => {
                    const place = placeAt(i, waiting);
                    if (typeof place === "string") {
                      const closed = place === "bet" && betClosed;
                      return (
                        <div key={i} className={s.card()}>
                          <div className={s.waiting({ closed })}>
                            <Card
                              card={place === "bet" ? betCard : waitingCard}
                              size="panel"
                              narrow={places > 3}
                              onClick={() => onOpenCard(place)}
                            />
                            {double && place === "waiting" && (
                              <DoubleBadge
                                times={double.times}
                                size="panel"
                                className={s.badge()}
                              />
                            )}
                            {place === "bet" && !betClosed && (
                              <DoubleBadge
                                card="all-or-nothing"
                                times={BET_TIMES}
                                size="panel"
                                className={s.badge()}
                              />
                            )}
                          </div>
                          <button
                            type="button"
                            disabled
                            className={adminButton({
                              size: "sm",
                              disabled: true,
                            })}
                          >
                            {closed
                              ? t("ui-bet-waiting.closed")
                              : t("ui-double-waiting.waiting")}
                          </button>
                        </div>
                      );
                    }
                    const card = hand[place];
                    // An empty place keeps a waiting card in its own.
                    if (!card) return i < last ? <div key={i} /> : null;
                    const off =
                      card.faceDown ||
                      locked ||
                      typing !== undefined ||
                      !playable.includes(card.card);
                    const isBet =
                      !card.faceDown && card.card === "all-or-nothing";
                    return (
                      <div key={i} className={s.card()}>
                        <Card
                          card={card}
                          size="panel"
                          narrow={places > 3}
                          onClick={() => onOpenCard(place)}
                        />
                        {card.faceDown ? (
                          <div
                            className={adminButton({
                              size: "sm",
                              disabled: true,
                            })}
                          >
                            {t("ui-admin-turn-controls.faceDown")}
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={off}
                            aria-describedby={isBet ? reasonId : undefined}
                            aria-label={t("ui-admin-turn-controls.playCard", {
                              card: t(`i18n-cards.${card.card}.name`),
                            })}
                            onClick={() => onPlay(card.card)}
                            className={adminButton({
                              size: "sm",
                              disabled: off,
                              className: fadeOff({ off }),
                            })}
                          >
                            {t("ui-admin-turn-controls.play")}
                          </button>
                        )}
                        {isBet && (
                          <ClosedReason id={reasonId} reason={closedReason} />
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className={s.hint()}>
                  {!anyWaiting && t("ui-admin-turn-controls.cardsHint")}
                  {double && <div>{t("ui-double-waiting.hint")}</div>}
                  {bet && (
                    <div>
                      {betClosed
                        ? t("all-or-nothing-closed.half")
                        : t("ui-bet-waiting.hint")}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </AdminMoment>
  );
}
