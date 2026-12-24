import type { CSSProperties } from "react";

import { config } from "../../engine/config";
import type {
  PublicCard,
  PublicPlayer,
  PublicTimer,
  ShopOption,
} from "../../engine/types";
import { t } from "../../i18n";
import { Card } from "../Card/Card";
import { CountdownRing } from "../CountdownRing/CountdownRing";
import { HAND_APART, inStep } from "../idle";
import { isBroke } from "./broke";
import { optionName } from "./optionName";
import { bought, shop } from "./variants";

export interface ShopProps {
  /** The buyer: `view.players` at `phase.order[phase.index]`. */
  player: PublicPlayer;
  /** `view.settings.shopPrices`. */
  prices: Record<ShopOption, number>;
  /** `phase.option`: set once a full-hand buyer has chosen (step 2). */
  option: ShopOption | null;
  /** `phase.bought`: the card is in the hand and Continuar takes Pular's place. */
  bought?: ShopOption;
  /** `view.countdown`, the shop timer. */
  timer: PublicTimer | null;
  now: number;
  /** Single screen: the options, the discard marks and Pular are buttons. */
  onChoose?: (option: ShopOption) => void;
  onDiscard?: (handIndex: number) => void;
  /** The design's Voltar at the discard step; the caller sends `shopChoose(null)`. */
  onBack?: () => void;
  /** Pular, or Continuar after a purchase. */
  onSkip?: () => void;
  onOpenCard?: (handIndex: number) => void;
}

const options = ["defense", "common", "uncommon", "rare"] as const;

function cardName(card: PublicCard) {
  return card.faceDown
    ? t("i18n-cards.type.defense")
    : t(`i18n-cards.${card.card}.name`);
}

/** A price tag or a mark moves with the `i`th card, which it lies on. */
const withCard = (i: number) =>
  ({ "--idle-at": `${i * HAND_APART}s` }) as CSSProperties;

/** The shopping round over a dark backdrop, for `Stage`'s overlay slot. */
export function Shop({
  player,
  prices,
  option,
  bought,
  timer,
  now,
  onChoose,
  onDiscard,
  onBack,
  onSkip,
  onOpenCard,
}: ShopProps) {
  const s = shop({ bought: bought !== undefined });
  const full = player.hand.length >= config.handSize;
  const discarding = full && option !== null;
  // Only the name is cut when it's long, so the question stays readable.
  const [before, after] = t(
    isBroke(player, prices) ? "anim-shop-skip.broke" : "ui-shop.ask",
  ).split("{name}");
  const points =
    player.score === 1
      ? t("ui-shop.pointsOne")
      : t("ui-shop.pointsN", { n: player.score });
  const leave = (
    <>
      {bought ? t("shop-leave-rules.continue") : t("ui-shop.skip")}
      {bought ? <ContinueIcon /> : <SkipIcon />}
    </>
  );

  return (
    <div data-discarding={discarding || undefined} className={s.root()}>
      <div aria-hidden="true" className={s.backdrop()} />
      <div className={s.floor()} />

      <div className={s.header()}>
        <div className={s.title()}>
          {before}
          <span className={s.name()}>{player.name}</span>
          {after}
        </div>
        <div className={s.points()}>
          {t("ui-shop.points")} <b className={s.score()}>{points}</b>
        </div>
      </div>
      {timer && (
        <div className={s.ring()}>
          <CountdownRing timer={timer} now={now} size="sm" />
        </div>
      )}

      <div className={s.options()}>
        {options.map((o, i) => {
          const price = prices[o];
          const affordable = price <= player.score;
          const other = option !== null && option !== o;
          const dimmed = !affordable || other;
          const v = shop({
            rare: o === "rare",
            dimmed,
            faded: other,
          });
          const back = (
            <div className={v.zoom()}>
              <Card
                card={{ faceDown: true, back: o }}
                idle={dimmed ? undefined : "shown"}
                idleAt={i * HAND_APART}
              />
              <div
                key={String(dimmed)}
                ref={dimmed ? undefined : inStep}
                style={withCard(i)}
                role="img"
                aria-label={
                  price === 1
                    ? t("ui-shop.costOne")
                    : t("ui-shop.cost", { n: price })
                }
                className={v.tag()}
              >
                {t("ui-shop.price", { n: price })}
              </div>
            </div>
          );
          return (
            <div key={o} className={v.option()}>
              {onChoose && affordable && option === null ? (
                <button
                  type="button"
                  aria-label={t("ui-shop.buy", { option: optionName(o) })}
                  onClick={() => onChoose(o)}
                  className={v.pick()}
                >
                  {back}
                </button>
              ) : (
                back
              )}
              <div className={v.keeps()}>
                {affordable ? (
                  <>
                    <span className={v.keepsLabel()}>{t("ui-shop.keeps")}</span>
                    <span className={v.keepsValue()}>
                      {player.score - price}
                    </span>
                  </>
                ) : (
                  <span className={v.short()}>
                    {t("ui-shop.short", { n: price - player.score })}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div aria-hidden="true" className={s.divider()} />

      <div className={s.hand()}>
        {player.hand.map((card, i) => (
          <div key={i} className={s.held()}>
            <Card
              card={card}
              idle={discarding ? "float" : undefined}
              idleAt={i * HAND_APART}
              onClick={onOpenCard && (() => onOpenCard(i))}
            />
            {discarding &&
              (onDiscard ? (
                <button
                  ref={inStep}
                  style={withCard(i)}
                  type="button"
                  aria-label={t("ui-shop.discard", { card: cardName(card) })}
                  onClick={() => onDiscard(i)}
                  className={s.mark()}
                >
                  <Cross />
                </button>
              ) : (
                <div
                  ref={inStep}
                  style={withCard(i)}
                  aria-hidden="true"
                  className={s.mark()}
                >
                  <Cross />
                </div>
              ))}
          </div>
        ))}
        {Array.from(
          { length: Math.max(0, config.handSize - player.hand.length) },
          (_, i) => (
            <div
              key={`empty-${i}`}
              role="img"
              aria-label={t("ui-shop.empty")}
              className={s.slot()}
            />
          ),
        )}
        {bought ? (
          <div className={s.note()}>
            <div className={s.noteTitle()}>
              {t("ui-shop.bought", {
                name: player.name,
                option: optionName(bought),
              })}
            </div>
            <div className={s.noteHint()}>
              {t("ui-shop.points")} <b className={s.score()}>{points}</b>
            </div>
          </div>
        ) : (
          full && (
            <div className={s.note()}>
              <div className={s.noteTitle()}>
                {t(discarding ? "ui-shop.whichLeaves" : "ui-shop.fullHand")}
              </div>
              <div className={s.noteHint()}>
                {t(discarding ? "ui-shop.onlyIfBuy" : "ui-shop.fullHandHint")}
              </div>
            </div>
          )
        )}
        <div className={s.actions()}>
          {discarding && onBack && (
            <button type="button" onClick={onBack} className={s.back()}>
              {t("ui-shop.back")}
            </button>
          )}
          {onSkip ? (
            <button type="button" onClick={onSkip} className={s.skip()}>
              {leave}
            </button>
          ) : (
            <div className={s.skip()}>{leave}</div>
          )}
        </div>
      </div>
    </div>
  );
}

function Cross() {
  return (
    <svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24">
      <path
        d="M4 4L20 20M20 4L4 20"
        className="stroke-white"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SkipIcon() {
  return (
    <svg
      aria-hidden="true"
      width="40"
      height="40"
      viewBox="0 0 24 24"
      className="shrink-0 fill-current"
    >
      <path d="M4 4l12 8-12 8zM17 4h3.5v16H17z" />
    </svg>
  );
}

/** Continuar's, beside its word. */
export function ContinueIcon() {
  return (
    <svg
      aria-hidden="true"
      width="40"
      height="40"
      viewBox="0 0 24 24"
      className="shrink-0 fill-current"
    >
      <path d="M5 4l14 8-14 8z" />
    </svg>
  );
}

export interface ShopBoughtProps {
  playerName: string;
  option: ShopOption;
  /** `card` of the `cardEarned` event with `source: "shop"` (a `PublicGameEvent`, so a defense is already masked). */
  card: PublicCard;
  /** Score after paying, and the price paid. */
  score: number;
  price: number;
  /** The round about to start, for "já vale na rodada 4". */
  nextRound: number;
}

/** The end frame of a purchase: the bought card big, the new score and where the card goes. */
export function ShopBought({
  playerName,
  option,
  card,
  score,
  price,
  nextRound,
}: ShopBoughtProps) {
  const s = bought();
  return (
    <div className={s.root()}>
      <div aria-hidden="true" className={s.backdrop()} />
      <div className={s.floor()}>
        <div className={s.info()}>
          <div className={s.row()}>
            <div className={s.line()}>
              {t("ui-shop.bought", {
                name: playerName,
                option: optionName(option),
              })}
            </div>
            <div className={s.total()}>
              <span className={s.score()}>{score}</span>
              <span className={s.delta()}>
                {t("ui-shop.price", { n: price })}
              </span>
            </div>
          </div>
          {card.faceDown ? (
            <>
              <div className={s.text()}>
                {t("i18n-cards.faceDown.nobodyKnows")}{" "}
                {t("i18n-cards.faceDown.reveal")}
              </div>
              <div className={s.faceDown()}>{t("ui-shop.toHandFaceDown")}</div>
            </>
          ) : (
            <div className={s.text()}>
              <b className={s.strong()}>{t("ui-shop.toHand")}</b>{" "}
              {t("ui-shop.toHandRound", { round: nextRound })}
            </div>
          )}
        </div>
      </div>
      <div className={s.card()}>
        <div className={s.zoom()}>
          <Card card={card} size="detail" />
        </div>
      </div>
    </div>
  );
}
