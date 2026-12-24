import {
  useEffect,
  useEffectEvent,
  type CSSProperties,
  type ReactNode,
} from "react";

import { t } from "../../i18n";
import { questionMark } from "../CardArt/art";
import { inStep, TILES_APART } from "../idle";
import { type Slot, rows, split, stageZoom } from "./rows";
import { hostTile, raised as raisedLook, shade, tile } from "./variants";

type WordBoardProps = {
  /** From PublicView: a hidden letter is null; spaces and hyphens show. */
  tiles: (string | null)[];
  /** Index into tiles, or null. */
  prizePosition: number | null;
  /** When given, each hidden tile is a button that calls it with its index in `tiles` (the engine's position). It is ignored while `guess` is given. */
  onPick?: (position: number) => void;
  /** The paused pick: every tile grey, no tabs, no buttons. It wins over `onPick`. */
  dimmed?: boolean;
  /**
   * Called with a pickable tile's position on pointer enter and focus, and with
   * null on leave and blur. Also called with null when the pick is off
   * (`dimmed`, or no `onPick`): the tiles stop being buttons, so no leave or
   * blur fires.
   */
  onPickHover?: (position: number | null) => void;
  /** What a letter earns on each closed tile, or earned on each `raised` one, which glows: they show `+{points}`. Missing: no points, no glow. */
  points?: number;
} & (
  | {
      look: "stage";
      /** Width the fan may take, in design px. Default 1720. Only sets the zoom: a long phrase wraps the same way at any width. */
      maxWidth?: number;
      /** Letters typed for the hidden tiles, in order. When given, the k-th hidden tile shows guess[k] and the next one the caret. */
      guess?: string;
      /** Positions in `tiles` drawn lifted, as the round end leaves them. */
      raised?: number[];
    }
  | {
      look: "host";
      /** HostView.word, to show hidden letters dashed; "" leaves them blank. The tiles are `--t` wide, 75 px when it isn't set. */
      word: string;
      /** As the stage look's. A typed letter wins over the word's. */
      guess?: string;
    }
);

const upper = (letter: string) => letter.toLocaleUpperCase("pt-BR");

const starPoints =
  "50.0,44.0 59.4,67.1 84.2,68.9 65.2,84.9 71.2,109.1 50.0,96.0 28.8,109.1 34.8,84.9 15.8,68.9 40.6,67.1";

function Star({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="12 40 76 73" className={className}>
      <polygon points={starPoints} strokeWidth={5} strokeLinejoin="round" />
    </svg>
  );
}

/** Not in the tile's label: every tile has the same number, which the Double's own badge tells. */
function TilePoints({
  points,
  className,
}: {
  points: number;
  className: string;
}) {
  return (
    <div aria-hidden="true" data-part="tile-points" className={className}>
      +{points}
    </div>
  );
}

const pickLabel = (number: number, prize: boolean) =>
  [t("ui-position-picker.pick", { n: number }), prize && t("ui-word.prize")]
    .filter(Boolean)
    .join(". ");

/** A typed letter's tile, or the caret's. */
const guessLabel = (number: number, prize: boolean, typed?: string) =>
  [
    typed
      ? t("ui-word-guess-input.typed", { n: number, letter: upper(typed) })
      : t("ui-word-guess-input.caret", { n: number }),
    prize && t("ui-word.prize"),
  ]
    .filter(Boolean)
    .join(". ");

/** What a pickable tile's button does. */
interface TilePick {
  onPick: () => void;
  onEnter: () => void;
  onLeave: () => void;
}

function PickButton({
  pick,
  label,
  className,
  children,
}: {
  pick: TilePick;
  label: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={pick.onPick}
      onPointerEnter={pick.onEnter}
      onPointerLeave={pick.onLeave}
      onFocus={pick.onEnter}
      onBlur={pick.onLeave}
      className={className}
    >
      {children}
    </button>
  );
}

function StageTile({
  slot,
  prize,
  typed,
  caret,
  badged,
  points,
  pick,
}: {
  slot: Slot;
  prize: boolean;
  typed?: string;
  caret?: boolean;
  /** The points badge sits on the tile, in the star's place. */
  badged?: boolean;
  /** Shown while closed. */
  points?: number;
  pick?: TilePick;
}) {
  const { letter, number } = slot;
  // By position, so opening a letter shifts no other tile.
  const idleAt = {
    "--idle-at": `${slot.index * TILES_APART}s`,
  } as CSSProperties;

  if (typed || caret) {
    const s = tile({ state: typed ? "typed" : "caret" });
    return (
      <div
        role="img"
        aria-label={guessLabel(number, prize, typed)}
        className={s.root()}
      >
        <div ref={inStep} className={s.face()} style={idleAt}>
          <div className={s.letter()}>
            {typed ? upper(typed) : <span className={s.caret()} />}
          </div>
          <div className={s.tab()}>{number}</div>
        </div>
      </div>
    );
  }

  const state =
    letter === null
      ? prize
        ? "hiddenPrize"
        : "hidden"
      : prize
        ? "prize"
        : "revealed";
  const s = tile({ state, pickable: pick !== undefined });
  const label = [
    letter === null
      ? t("ui-word.hidden", { n: number })
      : t("ui-word.revealed", { n: number, letter: upper(letter) }),
    prize && t(letter === null ? "ui-word.prize" : "ui-word.prizeRevealed"),
  ]
    .filter(Boolean)
    .join(". ");

  const body = (
    <div
      {...(!pick && { role: "img", "aria-label": label })}
      className={s.root()}
    >
      {/* Keyed, so the open letter gets a face with no loop. */}
      <div
        key={letter === null ? "closed" : "open"}
        ref={letter === null ? inStep : undefined}
        className={s.face()}
        style={letter === null ? idleAt : undefined}
      >
        {letter === null ? (
          <>
            <svg aria-hidden="true" viewBox="0 0 100 155" className={s.oval()}>
              <rect width={100} height={155} rx={50} className={s.ovalBack()} />
              {prize ? (
                <polygon
                  points={starPoints}
                  strokeWidth={5}
                  strokeLinejoin="round"
                />
              ) : (
                questionMark
              )}
            </svg>
            <div className={s.tab()}>{number}</div>
            {points !== undefined && (
              <TilePoints points={points} className={s.points()} />
            )}
          </>
        ) : (
          <>
            <div className={s.number()}>{number}</div>
            {prize && !badged && <Star className={s.star()} />}
            <div className={s.letter()}>{upper(letter)}</div>
            <div className={s.strip()}>
              <div aria-hidden="true" className={s.stripLetter()}>
                {upper(letter)}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );

  return pick ? (
    <PickButton
      pick={pick}
      label={pickLabel(number, prize)}
      className={s.button()}
    >
      {body}
    </PickButton>
  ) : (
    body
  );
}

// The host knows the word, so a hidden tile shows its letter, dashed.
// Never on the TV.
function HostTile({
  slot,
  prize,
  chars,
  pick,
  shading,
  points,
  order,
  typed,
  caret,
}: {
  slot: Slot;
  prize: boolean;
  chars: string[];
  pick?: TilePick;
  /** `shade()`'s class, when the tile is darkened. */
  shading?: string;
  /** Shown while closed. */
  points?: number;
  /** Its `z-index`. */
  order?: number;
  /** As the stage tile's. */
  typed?: string;
  caret?: boolean;
}) {
  if (typed || caret) {
    const s = hostTile({ state: "guess" });
    return (
      <div
        role="img"
        aria-label={guessLabel(slot.number, prize, typed)}
        className={s.root()}
      >
        <span className={s.number()}>{slot.number}</span>
        {typed ? upper(typed) : <span className={s.caret()} />}
      </div>
    );
  }

  const hidden = slot.letter === null;
  const letter = upper(slot.letter ?? chars[slot.index] ?? "");
  const s = hostTile({
    state: hidden ? "hidden" : "open",
    prize,
    pickable: pick !== undefined,
  });
  const label = [
    // No letter: the admin panel has the word hidden.
    letter === ""
      ? t("ui-word.hidden", { n: slot.number })
      : t(hidden ? "ui-word.hostHidden" : "ui-word.hostRevealed", { letter }),
    prize && t("ui-word.prize"),
  ]
    .filter(Boolean)
    .join(". ");

  const body = (
    <div
      {...(!pick && { role: "img", "aria-label": label })}
      className={s.root({ className: shading })}
      style={{ zIndex: order }}
    >
      <span className={pick ? s.tab() : s.number()}>{slot.number}</span>
      {prize && <Star className={s.star()} />}
      {letter}
      {hidden && points !== undefined && (
        <TilePoints points={points} className={s.points()} />
      )}
    </div>
  );

  return pick ? (
    <PickButton
      pick={pick}
      label={pickLabel(slot.number, prize)}
      className={s.button()}
    >
      {body}
    </PickButton>
  ) : (
    body
  );
}

export function WordBoard(props: WordBoardProps) {
  const {
    tiles,
    prizePosition,
    onPick,
    dimmed = false,
    onPickHover,
    points,
  } = props;
  const { guess } = props;
  const guessing = guess !== undefined;
  let hiddenCount = 0;
  /** What the guess puts on a tile; tiles are drawn in order. */
  const guessAt = (slot: Slot) => {
    if (guess === undefined || slot.letter !== null) return {};
    const k = hiddenCount++;
    return { typed: guess[k], caret: k === guess.length };
  };
  const picking = onPick !== undefined && !dimmed && !guessing;
  const pick = (slot: Slot): TilePick | undefined =>
    picking && slot.letter === null
      ? {
          onPick: () => onPick(slot.index),
          onEnter: () => onPickHover?.(slot.index),
          onLeave: () => onPickHover?.(null),
        }
      : undefined;
  /** For a tile, or for a gap with a null slot. */
  const shadeOf = (slot: Slot | null) =>
    dimmed
      ? shade({ by: "paused" })
      : picking && slot?.letter !== null
        ? shade({ by: "open" })
        : undefined;
  const parts = split(tiles);

  const endHover = useEffectEvent(() => onPickHover?.(null));
  useEffect(() => {
    if (!picking) endHover();
  }, [picking]);

  if (props.look === "host") {
    // Same characters as mask() in the engine, so indexes line up.
    const chars = [...props.word.normalize("NFC")];
    return (
      <div
        role="group"
        aria-label={t("ui-word.board")}
        className="isolate flex flex-wrap items-center gap-x-[calc(var(--tile)*0.32)] gap-y-1.5 [--tile:var(--t,75px)]"
      >
        {parts.map((part, i) =>
          part.kind === "gap" ? (
            part.hyphen && (
              <div
                key={i}
                aria-hidden="true"
                className={[
                  "-mx-[calc(var(--tile)*0.2)] font-letter text-[calc(var(--tile)*0.38)] leading-none text-brass-305",
                  shadeOf(null),
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                -
              </div>
            )
          ) : (
            // Wraps only when the tiles can't get any smaller.
            <div key={i} className="flex flex-wrap gap-1.5">
              {part.slots.map((slot) => (
                <HostTile
                  key={slot.index}
                  slot={slot}
                  prize={slot.index === prizePosition}
                  chars={chars}
                  {...guessAt(slot)}
                  pick={pick(slot)}
                  shading={shadeOf(slot)}
                  points={points}
                  // Over every later tile: the points hang over the row below,
                  // and the prize's star over the next tile.
                  order={
                    points === undefined ? undefined : tiles.length - slot.index
                  }
                />
              ))}
            </div>
          ),
        )}
      </div>
    );
  }

  const lines = rows(parts);
  const zoom = stageZoom(tiles, props.maxWidth);
  const { raised } = props;
  const up = raisedLook();

  return (
    <div
      role="group"
      aria-label={t("ui-word.board")}
      // Its closed tiles hold still while they are typed on or picked.
      data-still={guessing || dimmed || onPick !== undefined || undefined}
      className="flex flex-col items-center gap-y-10"
      style={{ zoom }}
    >
      {lines.map((line, r) => (
        <div key={r} className="flex items-center justify-center">
          {line.map((part, i) =>
            part.kind === "gap" ? (
              <div
                key={i}
                aria-hidden="true"
                className={[
                  "w-[70px] flex-none text-center font-letter text-[96px] leading-none text-brass-305",
                  shadeOf(null),
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                {part.hyphen && "-"}
              </div>
            ) : (
              <div key={i} className="flex flex-none">
                {part.slots.map((slot, j) => {
                  const lifted = raised?.includes(slot.index) ?? false;
                  const badged = lifted && points !== undefined;
                  return (
                    <div
                      key={slot.index}
                      className={
                        [
                          j > 0 && "-ml-[136px]",
                          lifted && up.lift(),
                          badged && up.glow(),
                          shadeOf(slot),
                        ]
                          .filter(Boolean)
                          .join(" ") || undefined
                      }
                    >
                      <StageTile
                        slot={slot}
                        prize={slot.index === prizePosition}
                        {...guessAt(slot)}
                        badged={badged}
                        points={points}
                        pick={pick(slot)}
                      />
                      {badged && (
                        // No role: anim-round-end counts tiles by role="img".
                        <div aria-hidden="true" className={up.badge()}>
                          +{points}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ),
          )}
        </div>
      ))}
    </div>
  );
}
