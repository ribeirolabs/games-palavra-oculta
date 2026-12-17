import type { ReactNode } from "react";

import { config } from "../../engine/config";
import { defenses } from "../../engine/deck";
import { timeLeft } from "../../engine/timer";
import type {
  Attack,
  CardId,
  CardSource,
  DefenseCardId,
  PublicCard,
  PublicPlayer,
  PublicTimer,
  ShopOption,
} from "../../engine/types";
import { t } from "../../i18n";
import { adminTurn } from "../AdminTurn/variants";
import { Card, type CardFace } from "../Card/Card";
import { CountdownRing } from "../CountdownRing/CountdownRing";
import { ChoiceOption, SkipArt } from "./ChoiceOption";
import { choice } from "./variants";

const isDefense = (id: CardId): id is DefenseCardId =>
  (defenses as readonly CardId[]).includes(id);

/** A face-down card is only ever "Defesa", so no text tells which one it is. */
const cardName = (card: PublicCard) =>
  card.faceDown
    ? t("i18n-cards.type.defense")
    : t(`i18n-cards.${card.card}.name`);

const optionName = (option: ShopOption) =>
  option === "defense"
    ? t("i18n-cards.type.defense")
    : t(`i18n-cards.rarity.${option}`);

/** Four options beside a lead card leave each one too narrow for the 0.9 card. */
const artZoom = (cramped: boolean) => (cramped ? "[zoom:0.6]" : "[zoom:0.9]");

/** The pause icon and "45 vez em pausa", on the right of the head. */
export function TurnPaused({
  turnTimer,
  now,
}: {
  turnTimer: PublicTimer;
  now: number;
}) {
  return (
    <div className={choice().aside()}>
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24">
        <path d="M6 4h4v16H6zM14 4h4v16h-4z" fill="currentColor" />
      </svg>
      <span>
        {Math.ceil(timeLeft(turnTimer, now) / 1000)}{" "}
        {t("ui-after-miss-prompt.turnPaused")}
      </span>
    </div>
  );
}

function Head({
  ring,
  title,
  subtitles,
  aside,
}: {
  ring?: ReactNode;
  title: string;
  subtitles: string[];
  aside?: ReactNode;
}) {
  const s = choice();
  return (
    <div className={s.head()}>
      {ring}
      <div className="min-w-0">
        <div className={s.title()}>{title}</div>
        {subtitles.map((line) => (
          <div key={line} className={s.subtitle()}>
            {line}
          </div>
        ))}
      </div>
      {aside}
    </div>
  );
}

/** The card the options answer to, on the left, with an arrow to them. */
function Lead({
  card,
  name,
  caption,
  captionTone = "brass",
  onOpen,
}: {
  card: CardFace;
  name?: string;
  caption?: string;
  captionTone?: "brass" | "cream";
  onOpen?: () => void;
}) {
  const s = choice({ caption: captionTone });
  return (
    <>
      <div className={s.lead()}>
        <Card card={card} onClick={onOpen} />
        {name && <div className={s.leadName()}>{name}</div>}
        {caption && <div className={s.leadCaption()}>{caption}</div>}
      </div>
      <svg
        aria-hidden="true"
        width="48"
        height="48"
        viewBox="0 0 24 24"
        className={s.arrow()}
      >
        <path d="M2 10h12V4l8 8-8 8v-6H2z" />
      </svg>
    </>
  );
}

export interface AdminCountdownProps {
  /** `phase.attack` while `phase.kind === "reaction"`. */
  attack: Attack;
  /** `view.players`: names and the target's revealed defenses. */
  players: PublicPlayer[];
  /** `view.countdown`. */
  countdown: PublicTimer;
  /** `view.turnTimer`, for "45 vez em pausa". */
  turnTimer: PublicTimer | null;
  now: number;
  /** `HostView.playable`: the defenses the target can play now. */
  playable: CardId[];
  /** Pause, menu or peek: every option disabled. */
  locked?: boolean;
  onDefend: (card: DefenseCardId) => void;
  onLetThrough: () => void;
  onOpenAttack?: () => void;
}

/** "Davi vai se defender?": one button per face-up defense, and Deixar passar. */
export function AdminCountdown({
  attack,
  players,
  countdown,
  turnTimer,
  now,
  playable,
  locked = false,
  onDefend,
  onLetThrough,
  onOpenAttack,
}: AdminCountdownProps) {
  const s = choice();
  const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? id;
  const last = attack.chain.at(-1);
  const attackName = t(`i18n-cards.${attack.card}.name`);
  const subtitle = last
    ? t(
        last.defense === "deflect"
          ? "ui-admin-choice.deflected"
          : "ui-admin-choice.reversed",
        { by: nameOf(last.by), target: nameOf(last.to) },
      )
    : t("ui-admin-choice.played", {
        from: nameOf(attack.from),
        card: attackName,
        target: nameOf(attack.target),
      });

  // Face-down cards are never drawn, so no defense id reaches the panel.
  const shown = (
    players.find((p) => p.id === attack.target)?.hand ?? []
  ).flatMap((card) => (!card.faceDown && isDefense(card.card) ? [card] : []));
  const zoom = artZoom(shown.length >= 3);
  // Three or more options beside the attack card.
  const cramped = shown.length >= 2;

  return (
    <section aria-label={t("ui-attack-countdown.region")} className={s.root()}>
      <Head
        ring={<CountdownRing timer={countdown} now={now} size="xs" />}
        title={t("ui-admin-choice.willDefend", {
          name: nameOf(attack.target),
        })}
        subtitles={[subtitle]}
        aside={turnTimer && <TurnPaused turnTimer={turnTimer} now={now} />}
      />
      <div className={s.body()}>
        <Lead
          card={{ faceDown: false, card: attack.card, roundsLeft: null }}
          caption={t("ui-admin-choice.attackOf", {
            name: nameOf(last?.by ?? attack.from),
          })}
          onOpen={onOpenAttack}
        />
        <div className={choice({ cramped }).options()}>
          {shown.map((card, i) => (
            <ChoiceOption
              key={i}
              tone="use"
              art={<Card card={card} className={zoom} />}
              label={t("ui-after-miss-prompt.use", {
                card: t(`i18n-cards.${card.card}.name`),
              })}
              detail={t(`i18n-cards.${card.card}.short`)}
              keyLabel={String(i + 1)}
              shortcut={String(i + 1)}
              disabled={locked || !playable.includes(card.card)}
              cramped={cramped}
              onClick={() => isDefense(card.card) && onDefend(card.card)}
            />
          ))}
          <ChoiceOption
            tone="decline"
            art={<SkipArt cramped={cramped} />}
            label={t("ui-admin-choice.letThrough")}
            detail={t(`i18n-cards.${attack.card}.short`)}
            keyLabel={t("ui-after-miss-prompt.keyEsc")}
            shortcut="Escape"
            disabled={locked}
            cramped={cramped}
            onClick={onLetThrough}
          />
        </div>
      </div>
    </section>
  );
}

export interface AdminShopProps {
  /** The buyer: `view.players` at `phase.order[phase.index]`. */
  player: PublicPlayer;
  prices: Record<ShopOption, number>;
  /** `phase.option`: set once a full-hand buyer has chosen. */
  option: ShopOption | null;
  /** `view.countdown`, the shop timer. */
  timer: PublicTimer | null;
  now: number;
  /** The round about to start: `view.roundNumber + 1`. */
  nextRound: number;
  locked?: boolean;
  onChoose: (option: ShopOption) => void;
  onDiscard: (handIndex: number) => void;
  /** Voltar: the caller sends `shopChoose(null)`. */
  onBack: () => void;
  onSkip: () => void;
}

const shopOptions = ["defense", "common", "uncommon", "rare"] as const;

/** "Nina quer comprar?": the four options, then which card leaves with a full hand. */
export function AdminShop({
  player,
  prices,
  option,
  timer,
  now,
  nextRound,
  locked = false,
  onChoose,
  onDiscard,
  onBack,
  onSkip,
}: AdminShopProps) {
  const s = choice();
  const button = adminTurn({ disabled: locked });
  const back = choice({ disabled: locked });
  const discarding = option !== null && player.hand.length >= config.handSize;
  const priceKeeps = (o: ShopOption) =>
    t("ui-admin-choice.priceKeeps", {
      price: prices[o],
      left: player.score - prices[o],
    });

  return (
    <section
      aria-label={t("ui-admin-choice.shopTitle", { n: nextRound })}
      className={s.root()}
    >
      <div className={s.banner()}>
        <div className={s.bannerTitle()}>
          {t("ui-admin-choice.shopTitle", { n: nextRound })}
        </div>
        <div className={s.subtitle()}>{t("ui-admin-choice.shopHint")}</div>
      </div>
      <Head
        ring={timer && <CountdownRing timer={timer} now={now} size="xs" />}
        title={
          discarding
            ? t("ui-shop.whichLeaves")
            : t("ui-admin-choice.wantsToBuy", { name: player.name })
        }
        subtitles={[
          discarding
            ? t("ui-admin-choice.fullHandHint")
            : player.score === 1
              ? t("ui-admin-choice.hasOnePoint")
              : t("ui-admin-choice.hasPoints", { n: player.score }),
        ]}
        aside={
          <div className="ml-auto flex shrink-0 items-center gap-3">
            {discarding && (
              <button
                type="button"
                disabled={locked}
                onClick={onBack}
                className={back.back()}
              >
                {t("ui-shop.back")}
              </button>
            )}
            <button
              type="button"
              aria-keyshortcuts="Escape"
              disabled={locked}
              onClick={onSkip}
              className={button.button()}
            >
              <svg
                aria-hidden="true"
                width="22"
                height="22"
                viewBox="0 0 24 24"
                className="fill-current"
              >
                <path d="M4 4l10 8-10 8zM16 4h4v16h-4z" />
              </svg>
              {t("ui-shop.skip")}
              <span aria-hidden="true" className={button.key()}>
                {t("ui-after-miss-prompt.keyEsc")}
              </span>
            </button>
          </div>
        }
      />
      {discarding ? (
        <div className={s.body()}>
          <Lead
            card={{ faceDown: true, back: option }}
            name={optionName(option)}
            caption={priceKeeps(option)}
            captionTone="cream"
          />
          <div className={choice({ cramped: true }).options()}>
            {player.hand.map((card, i) => (
              <ChoiceOption
                key={i}
                // The design's shop options have the grey edge.
                tone="decline"
                art={<Card card={card} className={artZoom(false)} />}
                label={t("ui-admin-choice.leaves", { card: cardName(card) })}
                detail={t("ui-admin-choice.swapFor", {
                  option: optionName(option),
                })}
                keyLabel={String(i + 1)}
                shortcut={String(i + 1)}
                disabled={locked}
                cramped
                onClick={() => onDiscard(i)}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className={s.options()}>
          {shopOptions.map((o, i) => {
            const short = prices[o] - player.score;
            return (
              <ChoiceOption
                key={o}
                tone="decline"
                art={
                  <Card
                    card={{ faceDown: true, back: o }}
                    className="[zoom:0.88]"
                  />
                }
                label={optionName(o)}
                detail={
                  short > 0 ? t("ui-shop.short", { n: short }) : priceKeeps(o)
                }
                keyLabel={String(i + 1)}
                shortcut={String(i + 1)}
                disabled={locked || short > 0}
                onClick={() => onChoose(o)}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}

export interface AdminDiscardProps {
  playerName: string;
  /** The waiting card, masked by the view when it is a face-down defense. */
  card: PublicCard;
  source: CardSource;
  hand: PublicCard[];
  locked?: boolean;
  /** Matches `resolveIncomingCard.discard`. */
  onDiscard: (discard: number | "new") => void;
  /** Only the new card opens: the hand cards sit inside their buttons. */
  onOpenCard?: (which: "new") => void;
}

const sourceKey = {
  streak: "ui-incoming-card.streak",
  prize: "ui-incoming-card.prize",
  lastPlace: "ui-incoming-card.lastPlace",
  start: "ui-incoming-card.other",
  shop: "ui-incoming-card.other",
  capture: "ui-incoming-card.other",
  steal: "ui-incoming-card.other",
} as const satisfies Record<CardSource, string>;

/** "Qual carta sai?" for an earned card with a full hand. No ring: every countdown waits. */
export function AdminDiscard({
  playerName,
  card,
  source,
  hand,
  locked = false,
  onDiscard,
  onOpenCard,
}: AdminDiscardProps) {
  const s = choice();
  const zoom = artZoom(true);
  return (
    <section aria-label={t("ui-incoming-card.region")} className={s.root()}>
      <Head
        title={t("ui-admin-choice.fullHandTitle")}
        subtitles={[
          t("ui-incoming-card.fullHand", { name: playerName }),
          t(sourceKey[source]),
        ].filter(Boolean)}
      />
      <div className={s.body()}>
        <Lead card={card} onOpen={onOpenCard && (() => onOpenCard("new"))} />
        <div className={choice({ cramped: true }).options()}>
          {hand.map((held, i) => (
            <ChoiceOption
              key={i}
              tone="use"
              art={<Card card={held} className={zoom} />}
              label={t("ui-admin-choice.leaves", { card: cardName(held) })}
              detail={t("ui-admin-choice.keepsNew", { card: cardName(card) })}
              keyLabel={String(i + 1)}
              shortcut={String(i + 1)}
              disabled={locked}
              cramped
              onClick={() => onDiscard(i)}
            />
          ))}
          <ChoiceOption
            tone="decline"
            art={<SkipArt cramped />}
            label={t("ui-incoming-card.refuse")}
            detail={t("ui-admin-choice.keepHand")}
            keyLabel={t("ui-after-miss-prompt.keyEsc")}
            shortcut="Escape"
            disabled={locked}
            cramped
            onClick={() => onDiscard("new")}
          />
        </div>
      </div>
    </section>
  );
}
