import { config } from "../../engine/config";
import { timeLeft } from "../../engine/timer";
import type {
  CardId,
  PlayerId,
  PublicPlayer,
  PublicTimer,
} from "../../engine/types";
import { t } from "../../i18n";
import { LeadCard } from "../AdminMoment/LeadCard";
import { pick } from "../AdminMoment/variants";
import { AttackBand } from "../AttackBand/AttackBand";
import { CancelPill } from "../CancelWindow/CancelPill";
import { Card } from "../Card/Card";
import { CardArt } from "../CardArt/CardArt";
import { marksOf } from "../marks";
import { AwayIcon } from "../PlayerPanel/icons";
import { row, stage, tile, tiles as adminTiles } from "./variants";

export interface TargetPickerProps {
  /** The card being aimed: the attack, or Deflect when `redirect`. */
  card: CardId;
  /** Who chooses: the attacker, or the defender who deflects. Left out of the list. */
  chooser: PlayerId;
  /** Deflect: "Davi desvia" instead of "Nina ataca". */
  redirect?: boolean;
  /** `PublicView.players`, in turn order. */
  players: PublicPlayer[];
  nextPlayer: PlayerId | null;
  /** `HostView.targets`. Absent on the TV: nothing is clickable. */
  pickable?: PlayerId[];
  /** Admin: left out with `pickable` given while the game is held, so every tile is disabled. */
  onPick?: (player: PlayerId) => void;
  /** Stage only: Cancelar, which undoes the play. Absent on the TV: no button. */
  onCancel?: () => void;
  /** Stage only: Cancelar stays, greyed out, while it can't be used. */
  cancelDisabled?: boolean;
  /** Stage only: draws Cancelar as a ring pill, which reads the window itself. Without it, a text button. */
  cancelWindow?: PublicTimer | null;
  /** A click on the attack card opens its details. Absent on the TV. */
  onOpenCard?: () => void;
  /** admin: only the body of an `AdminMoment`, whose head the caller draws. */
  layout?: "stage" | "admin";
  /** Stage only: the bottom strip. */
  tiles?: (string | null)[];
  prizePosition?: number | null;
  turnTimer?: PublicTimer | null;
  now?: number;
}

/** How a listed player can be chosen. */
type Choice =
  | { kind: "view" }
  | { kind: "unavailable" }
  | { kind: "pickable"; key: number };

/** Pickable rows are numbered in turn order, so key `n` picks `pickable[n − 1]`. An away player never is. */
function choiceOf(
  { id, away }: PublicPlayer,
  pickable: PlayerId[] | undefined,
  clickable: boolean,
): Choice {
  if (!clickable) return { kind: "view" };
  const index = away ? -1 : (pickable?.indexOf(id) ?? -1);
  return index < 0
    ? { kind: "unavailable" }
    : { kind: "pickable", key: index + 1 };
}

interface RowProps {
  player: PublicPlayer;
  choice: Choice;
  next: boolean;
  redirect: boolean;
  onPick?: (player: PlayerId) => void;
}

function Marks({
  cards,
  s,
}: {
  cards: ReturnType<typeof marksOf>;
  s: ReturnType<typeof row>;
}) {
  if (cards.length === 0) return null;
  return (
    <span className={s.marks()}>
      {cards.map((card) => (
        <span
          key={card}
          role="img"
          aria-label={t(`i18n-cards.${card}.name`)}
          className="flex flex-none"
        >
          <CardArt card={card} className={s[card]()} />
        </span>
      ))}
    </span>
  );
}

function PlayerRow({ player, choice, next, redirect, onPick }: RowProps) {
  const unavailable = choice.kind === "unavailable";
  const away = !!player.away;
  const dim = player.out || away || unavailable;
  const label = away
    ? t("sit-out-look.away")
    : unavailable
      ? t("ui-target-picker.unavailable")
      : player.out
        ? t("ui-target-picker.out")
        : next
          ? t("ui-target-picker.next")
          : null;
  const marks = marksOf(player);
  const s = row({
    dim,
    pickable: choice.kind === "pickable",
    away,
    givesWay: !unavailable && !away,
    many: marks.length > 2,
  });

  const content = (
    <>
      {/* The Deflect pick binds no number keys. */}
      {choice.kind !== "view" && !redirect && (
        <span aria-hidden="true" className={s.chip()}>
          {choice.kind === "pickable" ? choice.key : "–"}
        </span>
      )}
      <span className={s.who()}>
        <Marks cards={marks} s={s} />
        <span className={s.text()}>
          <span className={s.name()}>{player.name}</span>
          {label && (
            <span className={s.label()}>
              {away && <AwayIcon className="size-9" />}
              {label}
            </span>
          )}
        </span>
      </span>
      <span className={s.end()}>
        {/* The reason fills the room; their cards don't matter to this choice. */}
        {!unavailable && !away && (
          <span className={s.well()}>
            {player.hand.map((card, i) => (
              <Card key={i} card={card} size="mini" disabled={dim} />
            ))}
            {Array.from(
              { length: Math.max(0, config.handSize - player.hand.length) },
              (_, i) => (
                <span key={`empty-${i}`} className={s.slot()} />
              ),
            )}
          </span>
        )}
        <span className={s.score()}>{player.score}</span>
      </span>
    </>
  );

  return choice.kind === "pickable" && onPick ? (
    <button
      type="button"
      aria-label={t(
        redirect ? "ui-target-picker.sendTo" : "ui-target-picker.attack",
        { name: player.name },
      )}
      // The button's own name replaces its text, the label's too.
      aria-description={label ?? undefined}
      aria-keyshortcuts={redirect ? undefined : String(choice.key)}
      onClick={() => onPick(player.id)}
      className={s.root()}
    >
      {content}
    </button>
  ) : (
    <div className={s.root()}>{content}</div>
  );
}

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

function AdminTile({ player, choice, next, redirect, onPick }: RowProps) {
  const unavailable = choice.kind === "unavailable";
  const away = !!player.away;
  const dim = player.out || away || unavailable;
  const held = choice.kind === "pickable" && !onPick;
  const s = tile({ away, off: held ? "held" : dim ? "dim" : "no" });
  const label = away
    ? t("sit-out-look.away")
    : unavailable
      ? t("ui-target-picker.unavailable")
      : player.out
        ? t("ui-target-picker.isOut")
        : player.blocked
          ? t("i18n-cards.block.name")
          : player.cursed
            ? t("i18n-cards.curse.name")
            : player.tolled
              ? t("i18n-cards.toll.name")
              : player.pressured
                ? t("i18n-cards.pressure.name")
                : next
                  ? t("ui-target-picker.nextToPlay")
                  : null;

  const content = (
    <>
      <span data-cut title={player.name} className={s.name()}>
        {player.name}
      </span>
      <span className={s.score()}>{player.score}</span>
      <span className={s.label()}>
        {away && <AwayIcon className="size-4 text-iron-480" />}
        {label}
      </span>
    </>
  );

  return choice.kind === "pickable" ? (
    <button
      type="button"
      disabled={held}
      aria-label={t(
        redirect ? "ui-target-picker.sendTo" : "ui-target-picker.attack",
        { name: player.name },
      )}
      onClick={() => onPick?.(player.id)}
      className={s.root()}
    >
      {content}
    </button>
  ) : (
    <div className={s.root()}>{content}</div>
  );
}

// The rows' box and pitch in `tv-attack`: four rows fill the 580 px above the band.
const ROWS_WIDTH = 780;
const ROWS_HEIGHT = 580;
const ROW_PITCH = 149;
const ROW_GAP = 16;

/** Choosing the target of an attack, or where a Deflect sends it. */
export function TargetPicker({
  card,
  chooser,
  redirect = false,
  players,
  nextPlayer,
  pickable,
  onPick,
  onCancel,
  cancelWindow = null,
  cancelDisabled = false,
  onOpenCard,
  layout = "stage",
  tiles = [],
  prizePosition = null,
  turnTimer = null,
  now = 0,
}: TargetPickerProps) {
  const listed = players.filter((p) => p.id !== chooser);
  const chooserName = players.find((p) => p.id === chooser)?.name ?? chooser;
  const listItem = (Item: typeof PlayerRow, clickable: boolean) =>
    listed.map((player) => (
      <Item
        key={player.id}
        player={player}
        choice={choiceOf(player, pickable, clickable)}
        next={player.id === nextPlayer}
        redirect={redirect}
        onPick={onPick}
      />
    ));

  if (layout === "admin") {
    return (
      <div
        role="region"
        aria-label={t("ui-target-picker.region")}
        className={pick}
      >
        <LeadCard
          card={{ faceDown: false, card, roundsLeft: null }}
          onOpen={onOpenCard}
        >
          {t(
            redirect ? "ui-target-picker.defenseOf" : "ui-target-picker.cardOf",
            { name: chooserName },
          )}
        </LeadCard>
        <div className={adminTiles}>{listItem(AdminTile, true)}</div>
      </div>
    );
  }

  const s = stage();

  // More than four rows shrink as one block; the width stays, so rows only get shorter.
  const zoom = Math.min(1, ROWS_HEIGHT / (ROW_PITCH * listed.length - ROW_GAP));
  const turnSeconds = turnTimer
    ? Math.ceil(timeLeft(turnTimer, now) / 1000)
    : null;
  const paused = turnTimer?.endsAt === null;

  return (
    <div
      role="region"
      aria-label={t("ui-target-picker.region")}
      className={s.root()}
    >
      <div aria-hidden="true" className={s.attack()} />
      <div aria-hidden="true" className={s.players()} />
      <svg
        aria-hidden="true"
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

      <div className={s.headline()}>
        <span className={s.name()}>{chooserName}</span>
        <span className={s.verb()}>
          {t(
            redirect ? "ui-target-picker.deflects" : "ui-target-picker.attacks",
          )}
        </span>
      </div>
      <div className={s.who()}>{t("ui-target-picker.who")}</div>

      <div data-part="picker-card" className={s.tilt()}>
        <Card
          card={{ faceDown: false, card, roundsLeft: null }}
          idle="shown"
          className={s.zoom()}
          onClick={onOpenCard}
        />
      </div>
      <div className={s.caption()}>{t(`i18n-cards.${card}.short`)}</div>

      <div className={s.rows()}>
        {/* Zoom inside the placed box, so the offsets don't shrink with it. */}
        <div
          className={s.rowsZoom()}
          style={{ zoom, width: ROWS_WIDTH / zoom }}
        >
          {listItem(PlayerRow, onPick !== undefined)}
        </div>
      </div>

      <AttackBand tiles={tiles} prizePosition={prizePosition}>
        {turnSeconds !== null && (
          <div className={s.timer()}>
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
            <span className={s.seconds()}>{turnSeconds}</span>
            <span className={s.unit()}>
              {t(
                paused
                  ? "ui-target-picker.turnPaused"
                  : "ui-target-picker.seconds",
              )}
            </span>
          </div>
        )}
        {cancelWindow && (
          <div className={s.pill()}>
            <CancelPill window={cancelWindow} now={now} onCancel={onCancel} />
          </div>
        )}
        {!cancelWindow && onCancel && (
          <button
            type="button"
            aria-keyshortcuts="Escape"
            disabled={cancelDisabled}
            onClick={onCancel}
            className={s.cancel({ disabled: cancelDisabled })}
          >
            <CancelIcon size={26} />
            <span>{t("ui-target-picker.cancel")}</span>
            <span aria-hidden="true" className={s.key()}>
              {t("ui-target-picker.keyEsc")}
            </span>
          </button>
        )}
      </AttackBand>
    </div>
  );
}
