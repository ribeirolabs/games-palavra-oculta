import { defenses as defenseIds } from "../../engine/deck";
import { timeLeft } from "../../engine/timer";
import type {
  Attack,
  CardId,
  PublicPlayer,
  PublicTimer,
} from "../../engine/types";
import { t } from "../../i18n";
import { Card } from "../Card/Card";
import { CountdownRing } from "../CountdownRing/CountdownRing";
import { WordBoard } from "../WordBoard/WordBoard";
import { countdown } from "./variants";

export interface AttackCountdownProps {
  /** `phase.attack` while `phase.kind === "reaction"`. */
  attack: Attack;
  /** `view.players`: names, and the target's revealed defenses. */
  players: PublicPlayer[];
  /** `view.countdown`, the defense countdown. */
  countdown: PublicTimer;
  /** `view.turnTimer`, for "45 vez em pausa" in the word band. */
  turnTimer: PublicTimer | null;
  now: number;
  /** `view.tiles` and `view.prizePosition`, for the word band. */
  tiles: (string | null)[];
  prizePosition: number | null;
  /** Single screen: open the attack card's details. Absent on the TV. */
  onOpenAttack?: () => void;
  /** Single screen: open a defense's details, by its hand index. */
  onOpenDefense?: (handIndex: number) => void;
  /** Single screen only: `HostView.playable`. A shown defense not in it is dimmed. Absent on the TV: nothing dims. */
  playable?: CardId[];
}

// The band word is drawn at 0.6 of the stage size, 855 px wide at most.
const BAND_WORD_WIDTH = 1418;

/** The defense countdown (`tv-attack`), for `Stage`'s overlay slot. */
export function AttackCountdown({
  attack,
  players,
  countdown: timer,
  turnTimer,
  now,
  tiles,
  prizePosition,
  onOpenAttack,
  onOpenDefense,
  playable,
}: AttackCountdownProps) {
  const last = attack.chain.at(-1);
  const sender = last?.by ?? attack.from;
  const chain = last !== undefined;
  const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? id;

  // Face-down cards are never drawn, so no defense id reaches the screen.
  const shown = (
    players.find((p) => p.id === attack.target)?.hand ?? []
  ).flatMap((card, index) =>
    !card.faceDown && (defenseIds as readonly CardId[]).includes(card.card)
      ? [{ card, index }]
      : [],
  );
  const count = Math.min(Math.max(shown.length, 1), 3) as 1 | 2 | 3;

  const seconds = Math.ceil(timeLeft(timer, now) / 1000);
  const tone = timer.endsAt === null ? "grey" : seconds <= 4 ? "red" : "gold";

  const s = countdown({ chain, tone });
  const attackPlace = chain ? "right" : "left";
  const defensePlace = chain ? "left" : "right";

  const verb = !last
    ? "ui-attack-countdown.attacks"
    : last.defense === "deflect"
      ? "ui-attack-countdown.deflected"
      : "ui-attack-countdown.reversed";

  const headline = (
    place: "left" | "right",
    side: "attack" | "defense",
    name: string,
    text: string,
  ) => (
    <div className={s.headline({ place })}>
      {place === "right" && <span className={s.verb({ side })}>{text}</span>}
      <span className={s.name()}>{name}</span>
      {place === "left" && <span className={s.verb({ side })}>{text}</span>}
    </div>
  );

  const attackSide = (
    <div className={s.cardArea({ place: attackPlace })}>
      <div className={s.column()}>
        <div className={s.tilt({ place: attackPlace, glowing: true })}>
          <Card
            card={{ faceDown: false, card: attack.card, roundsLeft: null }}
            onClick={onOpenAttack}
            className={s.zoom()}
          />
          {last && (
            <div className={s.used()}>
              <Card
                card={{ faceDown: false, card: last.defense, roundsLeft: null }}
                className={s.usedZoom()}
              />
            </div>
          )}
        </div>
        <div className={s.caption()}>
          {t(`i18n-cards.${attack.card}.short`)}
        </div>
      </div>
    </div>
  );

  const defenseSide = (
    <div className={s.cardArea({ place: defensePlace, defenses: count })}>
      {shown.map(({ card, index }) => {
        const dim = playable !== undefined && !playable.includes(card.card);
        return (
          <div key={index} className={s.column({ defenses: count })}>
            <div className={s.tilt({ place: defensePlace, defenses: count })}>
              <Card
                card={card}
                disabled={dim}
                onClick={onOpenDefense && (() => onOpenDefense(index))}
                className={s.zoom({ defenses: count })}
              />
            </div>
            <div className={s.caption({ defenses: count, dim })}>
              {t(`i18n-cards.${card.card}.short`)}
            </div>
          </div>
        );
      })}
    </div>
  );

  const turnSeconds = turnTimer
    ? Math.ceil(timeLeft(turnTimer, now) / 1000)
    : null;

  return (
    <div
      role="region"
      aria-label={t("ui-attack-countdown.region")}
      className={s.root()}
    >
      <div aria-hidden="true" className={s.backdrop()}>
        <div className={s.half({ side: "attack" })} />
        <div className={s.half({ side: "defense" })} />
        <svg
          width={1920}
          height={784}
          viewBox="0 0 1920 784"
          className={s.diagonal()}
        >
          <path d="M1040 -20L880 804" strokeWidth={26} className="stroke-ink" />
          <path
            d="M1040 -20L880 804"
            strokeWidth={8}
            className="stroke-gold-260"
          />
        </svg>
      </div>
      <div aria-hidden="true" className={s.glow()} />
      <div className={s.ring()}>
        <CountdownRing timer={timer} now={now} size="lg" />
      </div>

      {headline(attackPlace, "attack", nameOf(sender), t(verb))}
      {headline(
        defensePlace,
        "defense",
        nameOf(attack.target),
        t("ui-attack-countdown.willDefend"),
      )}
      {attackSide}
      {defenseSide}

      <div className={s.band()} />
      {turnTimer && turnSeconds !== null && (
        <div className={s.bandTimer()}>
          {turnTimer.endsAt === null && (
            <svg
              aria-hidden="true"
              width={34}
              height={34}
              viewBox="0 0 40 40"
              fill="currentColor"
              className="block flex-none"
            >
              <path d="M8 5h9v30H8zM23 5h9v30h-9z" />
            </svg>
          )}
          <span>{turnSeconds}</span>
          <span className="text-[30px]">
            {t(
              turnTimer.endsAt === null
                ? "ui-attack-countdown.turnPaused"
                : "ui-attack-countdown.seconds",
            )}
          </span>
        </div>
      )}
      <div className={s.word()}>
        <div className="[zoom:.6]">
          <WordBoard
            look="stage"
            tiles={tiles}
            prizePosition={prizePosition}
            maxWidth={BAND_WORD_WIDTH}
          />
        </div>
      </div>
    </div>
  );
}
