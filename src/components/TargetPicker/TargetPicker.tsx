import { config } from "../../engine/config";
import { timeLeft } from "../../engine/timer";
import type {
  CardId,
  PlayerId,
  PublicPlayer,
  PublicTimer,
} from "../../engine/types";
import { t } from "../../i18n";
import { Card } from "../Card/Card";
import { CardArt } from "../CardArt/CardArt";
import { WordBoard } from "../WordBoard/WordBoard";
import { admin, row, stage, tile } from "./variants";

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
  onPick?: (player: PlayerId) => void;
  /** The design's Cancelar; the wire task dispatches undo. Absent on the TV: no button. */
  onCancel?: () => void;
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

/** Pickable rows are numbered in turn order, so key `n` picks `pickable[n − 1]`. */
function choiceOf(
  id: PlayerId,
  pickable: PlayerId[] | undefined,
  clickable: boolean,
): Choice {
  if (!clickable) return { kind: "view" };
  const index = pickable?.indexOf(id) ?? -1;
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
  player,
  className,
}: {
  player: PublicPlayer;
  className: (mark: "curse" | "block") => string;
}) {
  return (
    <>
      {player.blocked && (
        <span
          role="img"
          aria-label={t("i18n-cards.block.name")}
          className={className("block")}
        >
          <CardArt card="block" className="size-full" />
        </span>
      )}
      {player.cursed && (
        <span
          role="img"
          aria-label={t("i18n-cards.curse.name")}
          className={className("curse")}
        >
          <CardArt card="curse" className="size-full" />
        </span>
      )}
    </>
  );
}

function PlayerRow({ player, choice, next, redirect, onPick }: RowProps) {
  const unavailable = choice.kind === "unavailable";
  const dim = player.out || unavailable;
  const label = unavailable
    ? t("ui-target-picker.unavailable")
    : player.out
      ? t("ui-target-picker.out")
      : next
        ? t("ui-target-picker.next")
        : null;
  const s = row({
    dim,
    pickable: choice.kind === "pickable",
    next: next && !dim,
  });

  const content = (
    <>
      {choice.kind !== "view" && (
        <span aria-hidden="true" className={s.chip()}>
          {choice.kind === "pickable" ? choice.key : "–"}
        </span>
      )}
      <span className={s.who()}>
        <Marks player={player} className={(mark) => s.mark({ mark })} />
        <span className={s.name()}>{player.name}</span>
      </span>
      {label && <span className={s.label()}>{label}</span>}
      <span className={s.end()}>
        {/* The reason fills the room; their cards don't matter to this choice. */}
        {!unavailable && (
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
      aria-keyshortcuts={String(choice.key)}
      onClick={() => onPick(player.id)}
      className={s.root()}
    >
      {content}
    </button>
  ) : (
    <div aria-disabled={unavailable || undefined} className={s.root()}>
      {content}
    </div>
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
  const dim = player.out || unavailable;
  const s = tile({ dim, pickable: choice.kind === "pickable" });
  const label = unavailable
    ? t("ui-target-picker.unavailable")
    : player.out
      ? t("ui-target-picker.isOut")
      : player.blocked
        ? t("i18n-cards.block.name")
        : player.cursed
          ? t("i18n-cards.curse.name")
          : next
            ? t("ui-target-picker.nextToPlay")
            : "\u00a0";

  const content = (
    <>
      <span className={s.name()}>{player.name}</span>
      <span className={s.score()}>{player.score}</span>
      <span className={s.label()}>{label}</span>
      {choice.kind === "pickable" ? (
        <span aria-hidden="true" className={s.key()}>
          {choice.key}
        </span>
      ) : (
        <span className={s.spacer()} />
      )}
    </>
  );

  return choice.kind === "pickable" && onPick ? (
    <button
      type="button"
      aria-label={t(
        redirect ? "ui-target-picker.sendTo" : "ui-target-picker.attack",
        { name: player.name },
      )}
      aria-keyshortcuts={String(choice.key)}
      onClick={() => onPick(player.id)}
      className={s.root()}
    >
      {content}
    </button>
  ) : (
    <div aria-disabled={unavailable || undefined} className={s.root()}>
      {content}
    </div>
  );
}

// The admin tiles' room right of the card, and their pitch: four fit, more shrink.
const TILES_WIDTH = 760;
const TILE_PITCH = 190;
const TILE_GAP = 12;

// The rows' box and pitch in `tv-attack`: four rows fill the 580 px above the band.
const ROWS_WIDTH = 780;
const ROWS_HEIGHT = 580;
const ROW_PITCH = 149;
const ROW_GAP = 16;
// The band word is drawn at 0.6 of the stage size, 855 px wide at most.
const BAND_WORD_WIDTH = 1418;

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
  layout = "stage",
  tiles = [],
  prizePosition = null,
  turnTimer = null,
  now = 0,
}: TargetPickerProps) {
  const listed = players.filter((p) => p.id !== chooser);
  const chooserName = players.find((p) => p.id === chooser)?.name ?? chooser;
  const listItem = (Item: typeof PlayerRow) =>
    listed.map((player) => (
      <Item
        key={player.id}
        player={player}
        choice={choiceOf(player.id, pickable, onPick !== undefined)}
        next={player.id === nextPlayer}
        redirect={redirect}
        onPick={onPick}
      />
    ));

  if (layout === "admin") {
    const a = admin();
    const tilesZoom = Math.min(
      1,
      TILES_WIDTH / (TILE_PITCH * listed.length - TILE_GAP),
    );
    return (
      <div
        role="region"
        aria-label={t("ui-target-picker.region")}
        className={a.root()}
      >
        {onCancel && (
          <button
            type="button"
            aria-keyshortcuts="Escape"
            onClick={onCancel}
            className={a.cancel()}
          >
            <CancelIcon size={22} />
            <span>{t("ui-target-picker.cancel")}</span>
            <span aria-hidden="true" className={a.key()}>
              {t("ui-target-picker.keyEsc")}
            </span>
          </button>
        )}
        <div className={a.card()}>
          <Card card={{ faceDown: false, card, roundsLeft: null }} />
          <div className={a.owner()}>
            {t(
              redirect
                ? "ui-target-picker.defenseOf"
                : "ui-target-picker.cardOf",
              { name: chooserName },
            )}
          </div>
        </div>
        <div className={a.tiles()}>
          <div className="flex gap-3" style={{ zoom: tilesZoom }}>
            {listItem(AdminTile)}
          </div>
        </div>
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

      <div className={s.tilt()}>
        <Card
          card={{ faceDown: false, card, roundsLeft: null }}
          className={s.zoom()}
        />
      </div>
      <div className={s.caption()}>{t(`i18n-cards.${card}.short`)}</div>

      <div className={s.rows()}>
        {/* Zoom inside the placed box, so the offsets don't shrink with it. */}
        <div
          className={s.rowsZoom()}
          style={{ zoom, width: ROWS_WIDTH / zoom }}
        >
          {listItem(PlayerRow)}
        </div>
      </div>

      <div className={s.band()} />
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
      <div className={s.word()}>
        <div className={s.wordZoom()}>
          <WordBoard
            look="stage"
            tiles={tiles}
            prizePosition={prizePosition}
            maxWidth={BAND_WORD_WIDTH}
          />
        </div>
      </div>
      {onCancel && (
        <button
          type="button"
          aria-keyshortcuts="Escape"
          onClick={onCancel}
          className={s.cancel()}
        >
          <CancelIcon size={26} />
          <span>{t("ui-target-picker.cancel")}</span>
          <span aria-hidden="true" className={s.key()}>
            {t("ui-target-picker.keyEsc")}
          </span>
        </button>
      )}
    </div>
  );
}
