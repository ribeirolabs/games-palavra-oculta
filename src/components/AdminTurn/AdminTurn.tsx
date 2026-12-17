import type { ReactNode } from "react";

import { config } from "../../engine/config";
import { timeLeft } from "../../engine/timer";
import type {
  CardId,
  Letter,
  LetterState,
  PublicCard,
  PublicTimer,
} from "../../engine/types";
import { t } from "../../i18n";
import { Alphabet } from "../Alphabet/Alphabet";
import { Card } from "../Card/Card";
import { CountdownRing } from "../CountdownRing/CountdownRing";
import { adminTurn as styles } from "./variants";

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
  /** False once the player reached the wrong-letter limit. */
  canCallLetters: boolean;
  /** `view.wordValue`, for "Vale 8". */
  wordValue: number;
  /** The current player's hand, masked by the view. */
  hand: PublicCard[];
  /** `HostView.playable`. */
  playable: CardId[];
  onPause: () => void;
  onPass: () => void;
  onLetter: (letter: Letter) => void;
  onCorrect: () => void;
  onWrong: () => void;
  onPlay: (card: CardId) => void;
  /** Open a card's details, which the TV mirrors. */
  onOpenCard: (handIndex: number) => void;
}

const s = styles();

function Icon({
  d,
  size,
  stroke,
}: {
  d: string;
  size: number;
  stroke?: boolean;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className="block shrink-0"
      {...(stroke
        ? { fill: "none", stroke: "currentColor", strokeWidth: 4 }
        : { fill: "currentColor" })}
    >
      <path d={d} />
    </svg>
  );
}

function Key({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden="true" className={s.key()}>
      {children}
    </span>
  );
}

function SectionHead({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-8.5 items-center justify-between gap-4">
      {children}
    </div>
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
  canCallLetters,
  wordValue,
  hand,
  playable,
  onPause,
  onPass,
  onLetter,
  onCorrect,
  onWrong,
  onPlay,
  onOpenCard,
}: AdminTurnProps) {
  const name = { name: playerName };
  const late = turnTimer !== null && timeLeft(turnTimer, now) === 0;

  return (
    <div className={s.root()}>
      <div className={s.head()}>
        {turnTimer && (
          <CountdownRing
            timer={turnTimer}
            now={now}
            size="xs"
            warnSeconds={config.timerWarningSeconds}
          />
        )}
        <div className="flex min-w-0 flex-col gap-0.5">
          <div title={playerName} className={s.title()}>
            {t("ui-admin-turn-controls.turnOf", name)}
          </div>
          <div className={s.subtitle({ late })}>
            {late
              ? t("ui-admin-turn-controls.timeUp")
              : t("ui-admin-turn-controls.whatDid", name)}
          </div>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-3">
          <button
            type="button"
            aria-keyshortcuts="Space"
            onClick={onPause}
            className={s.button()}
          >
            <Icon
              size={22}
              d={paused ? "M7 4l13 8-13 8z" : "M6 4h4v16H6zM14 4h4v16h-4z"}
            />
            <span>
              {t(`ui-admin-turn-controls.${paused ? "resume" : "pause"}`)}
            </span>
            <Key>{t("ui-admin-turn-controls.keySpace")}</Key>
          </button>
          <button
            type="button"
            disabled={!canPass}
            aria-keyshortcuts="Shift+ArrowRight"
            onClick={onPass}
            className={s.button({
              tone: late ? "danger" : "plain",
              disabled: !canPass,
            })}
          >
            <Icon size={22} d="M4 4l10 8-10 8zM16 4h4v16h-4z" />
            <span>{t("ui-admin-turn-controls.pass")}</span>
            <Key>{t("ui-admin-turn-controls.keyPass")}</Key>
          </button>
        </div>
      </div>

      <div className="flex justify-between gap-11">
        <div className="flex flex-col gap-3">
          <SectionHead>
            <div className={s.sectionTitle()}>
              {t("ui-admin-turn-controls.letters")}
            </div>
            <div className="flex items-center gap-4">
              {legend.map(([swatch, label]) => (
                <div key={swatch} className="flex items-center gap-1.75">
                  <span className={s.legend({ swatch })} />
                  <span className="text-base/5 whitespace-nowrap text-brass-305">
                    {t(`ui-admin-turn-controls.${label}`)}
                  </span>
                </div>
              ))}
            </div>
          </SectionHead>
          <Alphabet
            letters={letters}
            size="admin"
            onLetter={canCallLetters && !locked ? onLetter : undefined}
          />
          {!canCallLetters && (
            <div className={s.subtitle()}>
              {t("ui-admin-turn-controls.noLetters", name)}
            </div>
          )}
        </div>

        <div className="flex w-94.5 shrink-0 flex-col">
          <div className="flex flex-col gap-3">
            <SectionHead>
              <div className={s.sectionTitle()}>
                {t("ui-admin-turn-controls.guess")}
              </div>
              <div className="text-[22px]/7 font-bold whitespace-nowrap text-gold-260">
                {t("ui-admin-turn-controls.worth", { n: wordValue })}
              </div>
            </SectionHead>
            <div className="flex gap-4.5">
              {(
                [
                  ["correct", "M4 13l5 5L20 6", "Shift+Enter", onCorrect],
                  ["wrong", "M5 5l14 14M19 5L5 19", "Shift+Backspace", onWrong],
                ] as const
              ).map(([tone, d, shortcut, onClick]) => (
                <div key={tone} className="flex flex-col gap-3">
                  <button
                    type="button"
                    disabled={locked}
                    aria-keyshortcuts={shortcut}
                    onClick={onClick}
                    className={s.guessButton({ tone, disabled: locked })}
                  >
                    <Icon size={29} d={d} stroke />
                    <span>{t(`ui-admin-turn-controls.${tone}`)}</span>
                  </button>
                  <div
                    aria-hidden="true"
                    className={s.hint({ className: "text-center" })}
                  >
                    {t(
                      tone === "correct"
                        ? "ui-admin-turn-controls.keyCorrect"
                        : "ui-admin-turn-controls.keyWrong",
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5.5 flex flex-col gap-2.5">
            <SectionHead>
              <div className={s.sectionTitle()}>
                {t("ui-admin-turn-controls.cards")}
              </div>
            </SectionHead>
            {hand.length === 0 ? (
              <div className={s.subtitle()}>
                {t("ui-admin-turn-controls.noCards", name)}
              </div>
            ) : (
              <>
                <div className="flex gap-3.5">
                  {hand.map((card, i) => {
                    const off =
                      card.faceDown || locked || !playable.includes(card.card);
                    return (
                      <div key={i} className={s.cardColumn()}>
                        <Card
                          card={card}
                          size="hand"
                          onClick={() => onOpenCard(i)}
                          className="[zoom:0.62]"
                        />
                        {card.faceDown ? (
                          <div className={s.playButton({ disabled: true })}>
                            {t("ui-admin-turn-controls.faceDown")}
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={off}
                            aria-label={t("ui-admin-turn-controls.playCard", {
                              card: t(`i18n-cards.${card.card}.name`),
                            })}
                            aria-keyshortcuts={String(i + 1)}
                            onClick={() => onPlay(card.card)}
                            className={s.playButton({ disabled: off })}
                          >
                            <span>{t("ui-admin-turn-controls.play")}</span>
                            <Key>{i + 1}</Key>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className={s.hint()}>
                  {t("ui-admin-turn-controls.cardsHint")}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
