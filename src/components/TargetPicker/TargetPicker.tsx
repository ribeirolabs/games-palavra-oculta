import { config } from "../../engine/config";
import type {
  CardId,
  PlayerId,
  PublicPlayer,
  PublicTimer,
} from "../../engine/types";
import { t } from "../../i18n";
import { Card } from "../Card/Card";
import { CardArt } from "../CardArt/CardArt";
import { row } from "./variants";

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
  const s = row({ dim, pickable: choice.kind === "pickable", next });
  const label = unavailable
    ? t("ui-target-picker.unavailable")
    : player.out
      ? t("ui-target-picker.out")
      : next
        ? t("ui-target-picker.next")
        : null;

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

/** Choosing the target of an attack, or where a Deflect sends it. */
export function TargetPicker({
  chooser,
  redirect = false,
  players,
  nextPlayer,
  pickable,
  onPick,
}: TargetPickerProps) {
  const listed = players.filter((p) => p.id !== chooser);
  return (
    <div role="region" aria-label={t("ui-target-picker.region")}>
      {listed.map((player) => (
        <PlayerRow
          key={player.id}
          player={player}
          choice={choiceOf(player.id, pickable, onPick !== undefined)}
          next={player.id === nextPlayer}
          redirect={redirect}
          onPick={onPick}
        />
      ))}
    </div>
  );
}
