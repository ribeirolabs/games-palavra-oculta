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
import { AdminMoment, NamedText } from "../AdminMoment/AdminMoment";
import { adminButton, keyChip } from "../AdminMoment/variants";
import { Alphabet } from "../Alphabet/Alphabet";
import { Card } from "../Card/Card";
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
  /** Combos the caller binds; in v1 only `Space` has a chip. */
  shortcuts?: readonly string[];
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
  shortcuts = [],
}: AdminTurnProps) {
  const space = shortcuts.includes("Space");
  const late = turnTimer !== null && timeLeft(turnTimer, now) === 0;
  const named = (key: "turnOf" | "whatDid" | "noCards") => (
    <NamedText
      text={t(`ui-admin-turn-controls.${key}`)}
      name={playerName}
      oneLine={key !== "turnOf"}
    />
  );

  return (
    <AdminMoment
      timer={turnTimer}
      now={now}
      warnSeconds={config.timerWarningSeconds}
      title={named("turnOf")}
      subtitle={late ? t("ui-admin-turn-controls.timeUp") : named("whatDid")}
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
            disabled={!canPass}
            onClick={onPass}
            className={adminButton({
              tone: late ? "danger" : "plain",
              disabled: !canPass,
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
              {t("ui-admin-turn-controls.letters")}
            </div>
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
            onLetter={canCallLetters && !locked ? onLetter : undefined}
          />
        </div>

        <div className={s.side()}>
          <div>
            <div className={s.sectionHead()}>
              <div className={s.sectionTitle()}>
                {t("ui-admin-turn-controls.guess")}
              </div>
              <div className={s.worth()}>
                {t("ui-admin-turn-controls.worth", { n: wordValue })}
              </div>
            </div>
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
            </div>
          </div>

          <div>
            <div className={s.sectionHead()}>
              <div className={s.sectionTitle()}>
                {t("ui-admin-turn-controls.cards")}
              </div>
            </div>
            {hand.length === 0 ? (
              <div className={s.noCards()}>{named("noCards")}</div>
            ) : (
              <>
                <div className={s.hand()}>
                  {hand.map((card, i) => {
                    const off =
                      card.faceDown || locked || !playable.includes(card.card);
                    return (
                      <div key={i} className={s.card()}>
                        <Card
                          card={card}
                          size="panel"
                          onClick={() => onOpenCard(i)}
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
                            aria-label={t("ui-admin-turn-controls.playCard", {
                              card: t(`i18n-cards.${card.card}.name`),
                            })}
                            onClick={() => onPlay(card.card)}
                            className={adminButton({
                              size: "sm",
                              disabled: off,
                            })}
                          >
                            {t("ui-admin-turn-controls.play")}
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
    </AdminMoment>
  );
}
