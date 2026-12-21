import { timeLeft } from "../../engine/timer";
import type {
  CardId,
  PlayerId,
  PublicCard,
  PublicPlayer,
  PublicTimer,
} from "../../engine/types";
import { t } from "../../i18n";
import { LeadCard } from "../AdminMoment/LeadCard";
import { pick } from "../AdminMoment/variants";
import { AttackBand } from "../AttackBand/AttackBand";
import { CancelPill } from "../CancelWindow/CancelPill";
import { Card } from "../Card/Card";
import { stage } from "../TargetPicker/variants";
import { steal } from "./variants";

export interface StealPickerProps {
  /** Who played Card Steal. */
  thief: PlayerId;
  /** Whose hand is shown: the `on` of the `card-steal` effect in `view.effects`. */
  target: PlayerId;
  /** `view.players`: names, and the target's masked hand. */
  players: PublicPlayer[];
  /** Face-up cards the thief can take. Absent on the TV: nothing is clickable or labelled. */
  pickable?: CardId[];
  /** Left out with `pickable` given: paused, so every card is dimmed and the reasons stay. */
  onPick?: (card: CardId) => void;
  /** Stage only: Cancelar, as in `TargetPicker`. Absent on the TV. */
  onCancel?: () => void;
  /** Stage only: draws Cancelar as a ring pill, which reads the window itself. Without it, a text button. */
  cancelWindow?: PublicTimer | null;
  /** The window has just started: the pill grows in. */
  enter?: boolean;
  /** admin: only the body of an `AdminMoment`, whose head the caller draws. */
  layout?: "stage" | "admin";
  /** Stage only: the word band. */
  tiles?: (string | null)[];
  prizePosition?: number | null;
  /** Stage only: the turn clock, as in `TargetPicker`. Absent on the TV. */
  turnTimer?: PublicTimer | null;
  now?: number;
}

// Copied from `TargetPicker`, which doesn't export it.
function CancelIcon({ size }: { size: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className="block flex-none"
    >
      <path
        d="M5 5l14 14M19 5L5 19"
        fill="none"
        stroke="currentColor"
        strokeWidth={4}
      />
    </svg>
  );
}

/** Choosing which of the target's cards Card Steal takes. */
export function StealPicker({
  thief,
  target,
  players,
  pickable,
  onPick,
  onCancel,
  cancelWindow = null,
  enter,
  layout = "stage",
  tiles = [],
  prizePosition = null,
  turnTimer = null,
  now = 0,
}: StealPickerProps) {
  const nameOf = (id: PlayerId) => players.find((p) => p.id === id)?.name ?? id;
  const thiefName = nameOf(thief);
  const targetName = nameOf(target);
  const hand = players.find((p) => p.id === target)?.hand ?? [];
  const count = Math.min(Math.max(hand.length, 1), 3) as 1 | 2 | 3;
  const s = steal({ layout, count });
  const stealCard: PublicCard = {
    faceDown: false,
    card: "card-steal",
    roundsLeft: null,
  };

  const takeable = (card: PublicCard) =>
    !card.faceDown && pickable?.includes(card.card) === true;
  const slots = hand.map((card, i) => {
    const id = card.faceDown ? null : card.card;
    const canTake = takeable(card);
    const reason =
      pickable === undefined || canTake
        ? null
        : card.faceDown
          ? t("ui-steal-picker.faceDown")
          : t("ui-steal-picker.held", { name: thiefName });
    const drawn = (
      <Card
        card={card}
        disabled={reason !== null || (canTake && !onPick)}
        className={s.card()}
      />
    );
    if (!canTake || id === null) {
      return (
        <div key={i} className={s.slot()}>
          {drawn}
          {reason && <span className={s.label()}>{reason}</span>}
        </div>
      );
    }
    // Pickable cards are keyed in hand order, so key `n` takes the n-th of them.
    // The admin binds no keys, so it draws no chips.
    const key = hand.slice(0, i + 1).filter(takeable).length;
    const keyed = layout === "stage" && onPick !== undefined;
    const chip = keyed ? (
      <span aria-hidden="true" className={s.chip()}>
        {key}
      </span>
    ) : (
      // The chip's room, so nothing moves without it.
      layout === "stage" && <span aria-hidden="true" className="h-16" />
    );
    return onPick ? (
      <button
        key={i}
        type="button"
        aria-label={t("ui-steal-picker.take", {
          card: t(`i18n-cards.${id}.name`),
        })}
        aria-keyshortcuts={keyed ? String(key) : undefined}
        onClick={() => onPick(id)}
        className={s.slot({ pickable: true })}
      >
        {drawn}
        {chip}
      </button>
    ) : (
      <div key={i} className={s.slot()}>
        {drawn}
        {chip}
      </div>
    );
  });

  const choice = (
    <div className={s.area()}>
      <div className={s.hand()}>{slots}</div>
      {pickable?.length === 0 && (
        <div className={s.nothing()}>
          {t("ui-steal-picker.nothing", { name: targetName })}
        </div>
      )}
    </div>
  );

  if (layout === "admin") {
    return (
      <div
        role="region"
        aria-label={t("ui-steal-picker.region")}
        className={pick}
      >
        <LeadCard card={stealCard}>
          {t("ui-target-picker.cardOf", { name: thiefName })}
        </LeadCard>
        {choice}
      </div>
    );
  }

  const st = stage();
  const turnSeconds = turnTimer
    ? Math.ceil(timeLeft(turnTimer, now) / 1000)
    : null;
  const paused = turnTimer?.endsAt === null;
  // The text around the name, so only the name is cut.
  const [whichBefore = "", whichAfter = ""] = t("ui-steal-picker.which", {
    name: "\u0000",
  }).split("\u0000");
  return (
    <div
      role="region"
      aria-label={t("ui-steal-picker.region")}
      className={st.root()}
    >
      <div aria-hidden="true" className={st.attack()} />
      <div aria-hidden="true" className={st.players()} />
      <svg
        aria-hidden="true"
        width={1920}
        height={784}
        viewBox="0 0 1920 784"
        className={st.diagonal()}
      >
        <path d="M1040 -20L880 804" strokeWidth={26} className="stroke-ink" />
        <path
          d="M1040 -20L880 804"
          strokeWidth={8}
          className="stroke-gold-260"
        />
      </svg>

      <div className={st.headline()}>
        <span className={st.name()}>{thiefName}</span>
        <span className={st.verb()}>{t("ui-steal-picker.steals")}</span>
      </div>
      <div className={st.who()}>
        <span className={s.which()}>
          <span className={s.whichText()}>{whichBefore}</span>
          <span className={s.whichName()}>{targetName}</span>
          <span className={s.whichText()}>{whichAfter}</span>
        </span>
      </div>

      <div data-part="picker-card" className={st.tilt()}>
        <Card card={stealCard} idle="shown" className={st.zoom()} />
      </div>
      <div className={st.caption()}>{t("i18n-cards.card-steal.short")}</div>

      <div className={st.rows()}>{choice}</div>

      <AttackBand tiles={tiles} prizePosition={prizePosition}>
        {turnSeconds !== null && (
          <div className={st.timer()}>
            {paused && (
              <svg
                aria-hidden="true"
                width={48}
                height={48}
                viewBox="0 0 40 40"
                className="block flex-none fill-gold-260"
              >
                <path d="M8 5h9v30H8zM23 5h9v30h-9z" />
              </svg>
            )}
            <span className={st.seconds()}>{turnSeconds}</span>
            <span className={st.unit()}>
              {t(
                paused
                  ? "ui-target-picker.turnPaused"
                  : "ui-target-picker.seconds",
              )}
            </span>
          </div>
        )}
        {cancelWindow && (
          <div className={st.pill()}>
            <CancelPill
              window={cancelWindow}
              now={now}
              onCancel={onCancel}
              enter={enter}
            />
          </div>
        )}
        {!cancelWindow && onCancel && (
          <button
            type="button"
            aria-keyshortcuts="Escape"
            onClick={onCancel}
            className={st.cancel()}
          >
            <CancelIcon size={26} />
            <span>{t("ui-target-picker.cancel")}</span>
            <span aria-hidden="true" className={st.key()}>
              {t("ui-target-picker.keyEsc")}
            </span>
          </button>
        )}
      </AttackBand>
    </div>
  );
}
