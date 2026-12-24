import { config } from "../../engine/config";
import { defenses } from "../../engine/deck";
import { isRevealing } from "../../engine/defenseReveal";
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
import { AdminMoment, NamedText } from "../AdminMoment/AdminMoment";
import { LeadCard } from "../AdminMoment/LeadCard";
import { ResumeButton } from "../AdminMoment/PickActions";
import { adminButton, optionCard } from "../AdminMoment/variants";
import { Card, type CardFace } from "../Card/Card";
import { cardName } from "../CardDetails/cardName";
import { ChoiceOption, SkipArt } from "./ChoiceOption";
import { optionName } from "../Shop/optionName";
import { choice } from "./variants";

const isDefense = (id: CardId): id is DefenseCardId =>
  (defenses as readonly CardId[]).includes(id);

/** The pause icon and "45 vez em pausa", on the right of the head. */
export function TurnPaused({
  turnTimer,
  now,
}: {
  turnTimer: PublicTimer;
  now: number;
}) {
  return (
    <div className={choice().held()}>
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
        <path d="M6 4h4v16H6zM14 4h4v16h-4z" fill="currentColor" />
      </svg>
      <span>
        {Math.ceil(timeLeft(turnTimer, now) / 1000)}{" "}
        {t("ui-after-miss-prompt.turnPaused")}
      </span>
    </div>
  );
}

/** The card the options answer to, on the left, with an arrow to them. */
function Lead({
  card,
  name,
  caption,
  onOpen,
  four = "no",
}: {
  card: CardFace;
  name?: string;
  caption?: string;
  onOpen?: () => void;
  /** As `choice`'s. */
  four?: "beside" | "no";
}) {
  const s = choice({ four });
  return (
    <>
      <LeadCard card={card} onOpen={onOpen}>
        {name && <span className={s.leadName()}>{name}</span>}
        {caption && <span className={s.leadCaption()}>{caption}</span>}
      </LeadCard>
      <svg aria-hidden="true" viewBox="0 0 24 24" className={s.arrow()}>
        <path d="M2 10h12V4l8 8-8 8v-6H2z" />
      </svg>
    </>
  );
}

export interface AdminCountdownProps {
  /** `phase.attack` while `phase.kind === "reaction"`. */
  attack: Attack;
  /** `view.players`: names and the target's defenses. A face-down one can't be used until its turn. */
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
  /** Continuar, under the host's own pause. */
  onResume?: () => void;
}

/** "Davi vai se defender?": one button per defense, and Deixar passar. Nobody answers until they are all up. */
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
  onResume,
}: AdminCountdownProps) {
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

  // Only a defense can be face down, and it has no id here.
  const shown = (
    players.find((p) => p.id === attack.target)?.hand ?? []
  ).filter((card) => card.faceDown || isDefense(card.card));
  const four = shown.length === 3 ? "beside" : "no";
  const s = choice({ four });

  return (
    <AdminMoment
      label={t("ui-attack-countdown.region")}
      timer={countdown}
      now={now}
      title={
        <NamedText
          text={t("ui-admin-choice.willDefend")}
          name={nameOf(attack.target)}
        />
      }
      subtitle={subtitle}
      actions={
        <>
          {turnTimer && <TurnPaused turnTimer={turnTimer} now={now} />}
          {onResume && <ResumeButton onClick={onResume} />}
        </>
      }
    >
      <div className={s.body()}>
        <Lead
          four={four}
          card={{ faceDown: false, card: attack.card, roundsLeft: null }}
          caption={t("ui-admin-choice.attackOf", {
            name: nameOf(last?.by ?? attack.from),
          })}
          onOpen={onOpenAttack}
        />
        <div className={s.options()}>
          {shown.map((card, i) => (
            <ChoiceOption
              key={i}
              tone="use"
              art={<Card card={card} className={optionCard} />}
              label={
                card.faceDown
                  ? t("i18n-cards.faceDown.title")
                  : t("ui-after-miss-prompt.use", { card: cardName(card) })
              }
              detail={t(
                card.faceDown
                  ? "i18n-cards.faceDown.nobodyKnows"
                  : `i18n-cards.${card.card}.short`,
              )}
              disabled={
                locked || card.faceDown || !playable.includes(card.card)
              }
              onClick={() =>
                !card.faceDown && isDefense(card.card) && onDefend(card.card)
              }
            />
          ))}
          <ChoiceOption
            tone="decline"
            art={<SkipArt />}
            label={t("ui-admin-choice.letThrough")}
            detail={t(`i18n-cards.${attack.card}.short`)}
            disabled={locked || isRevealing(countdown)}
            onClick={onLetThrough}
          />
        </div>
      </div>
    </AdminMoment>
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
  /** Continuar, under the host's own pause. */
  onResume?: () => void;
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
  onResume,
}: AdminShopProps) {
  const s = choice({ disabled: locked, four: "alone" });
  const title = t("ui-admin-choice.shopTitle", { n: nextRound });
  const discarding = option !== null && player.hand.length >= config.handSize;
  const priceKeeps = (o: ShopOption) =>
    t("ui-admin-choice.priceKeeps", {
      price: prices[o],
      left: player.score - prices[o],
    });

  return (
    <AdminMoment
      label={title}
      banner={
        <div className={s.banner()}>
          <div className={s.bannerTitle()}>{title}</div>
          <div className={s.bannerHint()}>{t("ui-admin-choice.shopHint")}</div>
          <div className={s.bannerLine()} />
        </div>
      }
      timer={timer}
      now={now}
      title={
        discarding ? (
          t("ui-shop.whichLeaves")
        ) : (
          <NamedText
            text={t("ui-admin-choice.wantsToBuy")}
            name={player.name}
          />
        )
      }
      subtitle={
        discarding
          ? t("ui-admin-choice.fullHandHint")
          : player.score === 1
            ? t("ui-admin-choice.hasOnePoint")
            : t("ui-admin-choice.hasPoints", { n: player.score })
      }
      actions={
        <>
          {onResume && <ResumeButton onClick={onResume} />}
          {discarding && (
            <button
              type="button"
              disabled={locked}
              onClick={onBack}
              className={s.back()}
            >
              {t("ui-shop.back")}
            </button>
          )}
          <button
            type="button"
            disabled={locked}
            onClick={onSkip}
            className={adminButton({ disabled: locked })}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="fill-current"
            >
              <path d="M4 4l10 8-10 8zM16 4h4v16h-4z" />
            </svg>
            {t("ui-shop.skip")}
          </button>
        </>
      }
    >
      {discarding ? (
        <div className={s.body()}>
          <Lead
            card={{ faceDown: true, back: option }}
            name={optionName(option)}
            caption={priceKeeps(option)}
          />
          <div className={choice().options()}>
            {player.hand.map((card, i) => (
              <ChoiceOption
                key={i}
                // The design's shop options have the grey edge.
                tone="decline"
                art={<Card card={card} className={optionCard} />}
                label={t("ui-admin-choice.leaves", { card: cardName(card) })}
                detail={t("ui-admin-choice.swapFor", {
                  option: optionName(option),
                })}
                disabled={locked}
                onClick={() => onDiscard(i)}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className={`pt-2.5 ${s.options()}`}>
          {shopOptions.map((o) => {
            const short = prices[o] - player.score;
            return (
              <ChoiceOption
                key={o}
                tone="decline"
                art={
                  <Card
                    card={{ faceDown: true, back: o }}
                    className={optionCard}
                  />
                }
                label={optionName(o)}
                detail={
                  short > 0 ? t("ui-shop.short", { n: short }) : priceKeeps(o)
                }
                disabled={locked || short > 0}
                onClick={() => onChoose(o)}
              />
            );
          })}
        </div>
      )}
    </AdminMoment>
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
  /** Continuar, under the host's own pause. */
  onResume?: () => void;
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
  onResume,
}: AdminDiscardProps) {
  const four = hand.length === 3 ? "beside" : "no";
  const s = choice({ four });
  return (
    <AdminMoment
      label={t("ui-incoming-card.region")}
      opaque
      timer={null}
      now={0}
      title={t("ui-admin-choice.fullHandTitle")}
      subtitle={
        <>
          <NamedText
            text={t("ui-incoming-card.fullHand")}
            name={playerName}
            oneLine
          />
          <span className="block">{t(sourceKey[source])}</span>
        </>
      }
      actions={onResume && <ResumeButton onClick={onResume} />}
    >
      <div className={s.body()}>
        <Lead
          four={four}
          card={card}
          onOpen={onOpenCard && (() => onOpenCard("new"))}
        />
        <div className={s.options()}>
          {hand.map((held, i) => (
            <ChoiceOption
              key={i}
              tone="use"
              art={<Card card={held} className={optionCard} />}
              label={t("ui-admin-choice.leaves", { card: cardName(held) })}
              detail={t("ui-admin-choice.keepsNew", { card: cardName(card) })}
              disabled={locked}
              onClick={() => onDiscard(i)}
            />
          ))}
          <ChoiceOption
            tone="decline"
            art={<SkipArt />}
            label={t("ui-incoming-card.refuse")}
            detail={t("ui-admin-choice.keepHand")}
            disabled={locked}
            onClick={() => onDiscard("new")}
          />
        </div>
      </div>
    </AdminMoment>
  );
}
