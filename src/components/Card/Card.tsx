import type { CSSProperties } from "react";

import { config } from "../../engine/config";
import { cardType, defenses } from "../../engine/deck";
import type {
  CardId,
  CardType,
  PublicCard,
  Rarity,
  ShopOption,
} from "../../engine/types";
import { t } from "../../i18n";
import { CardArt, CardBackArt, CardHatch, RareFrame } from "../CardArt/CardArt";
import { inStep } from "../idle";
import { card as styles, type CardVariants } from "./variants";

export type CardFace =
  | PublicCard
  /** A shop option's back; `{ faceDown: true }` alone is the defense back. */
  | { faceDown: true; back: ShopOption };

export interface CardProps {
  card: CardFace;
  /** The admin's: "row" in the player rows, and "panel", as wide as its place, in the turn's hand. */
  size?: "mini" | "hand" | "detail" | "row" | "panel";
  /** "hand" and "panel" only: one of four places, so its name changes size to stay readable. */
  narrow?: boolean;
  disabled?: boolean;
  /** How it moves while nothing happens: in the hand, small in another player's panel, or shown on its own or for sale. */
  idle?: "float" | "mini" | "shown";
  /** How far ahead of the page its loop is, in seconds: from its place alone, so a face-down card tells nothing. */
  idleAt?: number;
  /** When given, the card is a button (open the card details). */
  onClick?: () => void;
  className?: string;
}

type Look = NonNullable<CardVariants["look"]>;

const rarityOf = Object.fromEntries(
  Object.entries(config.rarity).flatMap(([level, cards]) =>
    cards.map((id) => [id, level as Rarity]),
  ),
) as Record<CardId, Rarity>;

const backLook = {
  defense: "backDefense",
  common: "backCommon",
  uncommon: "backUncommon",
  rare: "backRare",
} as const satisfies Record<ShopOption, Look>;

const diamonds = { common: 1, uncommon: 2, rare: 3 } as const;

/** Defenses are grey even though their engine type is `reaction`. */
function lookOf(id: CardId): CardType | "defense" {
  return (defenses as readonly CardId[]).includes(id)
    ? "defense"
    : cardType[id];
}

export function Card({
  card,
  size = "hand",
  narrow = false,
  disabled = false,
  idle,
  idleAt = 0,
  onClick,
  className,
}: CardProps) {
  const back = card.faceDown ? ("back" in card ? card.back : "defense") : null;
  const id = card.faceDown ? null : card.card;
  const faceLook = id ? lookOf(id) : null;
  const look = back ? backLook[back] : faceLook!;
  const rarity = id ? rarityOf[id] : null;
  const rare = back ? back === "rare" : rarity === "rare";
  const s = styles({ look, rare, size, narrow, disabled, idle });

  const name = id
    ? t(`i18n-cards.${id}.name`)
    : back === "defense"
      ? t("i18n-cards.type.defense")
      : t(`i18n-cards.rarity.${back!}`);
  const ariaLabel = id
    ? name
    : back === "defense"
      ? t("i18n-cards.faceDown.label")
      : t(`ui-card.back.${back!}`);
  const roundsLeft = card.faceDown ? null : card.roundsLeft;

  const icon = id ? (
    <CardArt card={id} className={s.icon()} />
  ) : (
    <CardBackArt back={back!} className={s.icon()} />
  );

  const body = (
    // Keyed, so a new loop starts in step.
    <div
      key={idle}
      ref={idle && inStep}
      className={s.face()}
      style={idle && ({ "--idle-at": `${idleAt}s` } as CSSProperties)}
    >
      <div className={s.frame()}>
        {size === "mini" || size === "row" ? (
          icon
        ) : (
          <div className={s.content()}>
            {back && back !== "rare" && size !== "panel" && (
              <CardHatch className={s.hatch()} />
            )}
            {rare && (
              <>
                {/* Under 180 px high the thin inner frame would be a blur. */}
                {size !== "panel" && <RareFrame className={s.ornament()} />}
                <div aria-hidden="true" className={s.rays()}>
                  <div className={s.beams()} />
                </div>
              </>
            )}
            <div className={s.medallion()}>{icon}</div>
            {(size !== "detail" || !back) && (
              <div data-part="card-name" className={s.label()}>
                {name}
              </div>
            )}
            {size === "detail" && id && rarity && faceLook && (
              <>
                <div className={s.text()}>{t(`i18n-cards.${id}.short`)}</div>
                <div className={s.footer()}>
                  <span>{t(`i18n-cards.type.${faceLook}`)}</span>
                  <span className="flex items-center gap-2">
                    <Diamonds
                      count={diamonds[rarity]}
                      className={s.diamonds()}
                    />
                    <span>{t(`i18n-cards.rarity.${rarity}`)}</span>
                  </span>
                </div>
              </>
            )}
          </div>
        )}
      </div>
      {roundsLeft !== null && (
        <div
          role="img"
          aria-label={t("ui-card.roundsLeft", {
            left: roundsLeft,
            total: config.rareExpiryRounds,
          })}
          className={s.pips()}
        >
          {Array.from({ length: config.rareExpiryRounds }, (_, i) => (
            <div key={i} className={s.pip({ filled: i < roundsLeft })} />
          ))}
        </div>
      )}
      {/* A shop option says what it is; any other back never tells. */}
      {rare && ((idle === "float" && id) || (idle === "shown" && back)) && (
        <div ref={inStep} aria-hidden="true" className={s.glow()} />
      )}
    </div>
  );

  const root = s.root({ className });
  return onClick ? (
    <button
      type="button"
      aria-label={ariaLabel}
      onClick={onClick}
      className={`${root} cursor-pointer focus-visible:ring-4 focus-visible:ring-gold-260 focus-visible:outline-none`}
    >
      {body}
    </button>
  ) : (
    <div role="group" aria-label={ariaLabel} className={root}>
      {body}
    </div>
  );
}

function Diamonds({ count, className }: { count: number; className: string }) {
  return (
    <svg
      aria-hidden="true"
      width={17 * count}
      height={18}
      viewBox={`0 0 ${17 * count} 18`}
      fill="currentColor"
      className={className}
    >
      {Array.from({ length: count }, (_, i) => (
        <path key={i} d={`M${8.5 + 17 * i} 1l7 8-7 8-7-8z`} />
      ))}
    </svg>
  );
}
