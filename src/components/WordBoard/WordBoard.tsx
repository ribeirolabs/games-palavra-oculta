import { t } from "../../i18n";
import { questionMark } from "../CardArt/art";
import { hostTile, tile } from "./variants";

type WordBoardProps = {
  /** From PublicView: a hidden letter is null; spaces and hyphens show. */
  tiles: (string | null)[];
  /** Index into tiles, or null. */
  prizePosition: number | null;
  /** When given, each hidden tile is a button that calls it with its index in `tiles` (the engine's position). On the stage look it is ignored while `guess` is given. */
  onPick?: (position: number) => void;
} & (
  | {
      look: "stage";
      /** Width the fan may take, in design px. Default 1720. Only sets the zoom: a long phrase wraps the same way at any width. */
      maxWidth?: number;
      /** Letters typed for the hidden tiles, in order. When given, the k-th hidden tile shows guess[k] and the next one the caret. */
      guess?: string;
    }
  | {
      look: "host";
      /** HostView.word, to show hidden letters dashed. */
      word: string;
    }
);

type Slot = { index: number; number: number; letter: string | null };
type Part = { kind: "group"; slots: Slot[] } | { kind: "gap"; hyphen: boolean };

const TILE = 278;
const STEP = 142; // 278 minus the 136 px overlap
const GAP = 70;
const TILE_HEIGHT = 336;
const ROW_GAP = 40; // clears a tile lifted 34 px by anim-letter, plus outlines
const SLOT_WIDTH = 1720;
const SLOT_HEIGHT = 390; // Stage's word slot (`C/Stage/variants.ts`)
const TWO_ROW_ZOOM = SLOT_HEIGHT / (2 * TILE_HEIGHT + ROW_GAP);

// Spaces and hyphens split the word into groups; numbers count letters only.
function split(tiles: (string | null)[]): Part[] {
  const parts: Part[] = [];
  let group: Slot[] = [];
  let number = 0;
  tiles.forEach((letter, index) => {
    if (letter === " " || letter === "-") {
      if (group.length) parts.push({ kind: "group", slots: group });
      parts.push({ kind: "gap", hyphen: letter === "-" });
      group = [];
    } else {
      group.push({ index, number: ++number, letter });
    }
  });
  if (group.length) parts.push({ kind: "group", slots: group });
  return parts;
}

const width = (parts: Part[]) =>
  parts.reduce(
    (sum, part) =>
      sum + (part.kind === "gap" ? GAP : TILE + STEP * (part.slots.length - 1)),
    0,
  );

// Two rows, split at the space that best balances them, only when that gives
// bigger tiles in the stage slot than one shrunken row. Hyphens never break.
// The shape depends only on the word, so every look of it matches.
function rows(parts: Part[]): Part[][] {
  let best: Part[][] | undefined;
  let bestWidth = Infinity;
  parts.forEach((part, i) => {
    if (part.kind !== "gap" || part.hyphen) return;
    const pair = [parts.slice(0, i), parts.slice(i + 1)];
    const wider = Math.max(...pair.map(width));
    if (wider < bestWidth) {
      best = pair;
      bestWidth = wider;
    }
  });
  const oneRow = Math.min(1, SLOT_WIDTH / width(parts));
  const twoRows = Math.min(1, SLOT_WIDTH / bestWidth, TWO_ROW_ZOOM);
  return best && twoRows > oneRow ? best : [parts];
}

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

const pickLabel = (number: number, prize: boolean) =>
  [t("ui-position-picker.pick", { n: number }), prize && t("ui-word.prize")]
    .filter(Boolean)
    .join(". ");

function StageTile({
  slot,
  prize,
  typed,
  caret,
  onPick,
}: {
  slot: Slot;
  prize: boolean;
  typed?: string;
  caret?: boolean;
  onPick?: () => void;
}) {
  const { letter, number } = slot;

  if (typed || caret) {
    const s = tile({ state: typed ? "typed" : "caret" });
    const label = [
      typed
        ? t("ui-word-guess-input.typed", { n: number, letter: upper(typed) })
        : t("ui-word-guess-input.caret", { n: number }),
      prize && t("ui-word.prize"),
    ]
      .filter(Boolean)
      .join(". ");
    return (
      <div role="img" aria-label={label} className={s.root()}>
        <div className={s.letter()}>
          {typed ? upper(typed) : <span className={s.caret()} />}
        </div>
        <div className={s.tab()}>{number}</div>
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
  const pickable = letter === null && onPick !== undefined;
  const s = tile({ state, pickable });
  const label = [
    letter === null
      ? t("ui-word.hidden", { n: number })
      : t("ui-word.revealed", { n: number, letter: upper(letter) }),
    prize && t(letter === null ? "ui-word.prize" : "ui-word.prizeRevealed"),
  ]
    .filter(Boolean)
    .join(". ");
  const Root = pickable ? "button" : "div";

  return (
    <Root
      {...(pickable
        ? {
            type: "button",
            "aria-label": pickLabel(number, prize),
            onClick: onPick,
          }
        : { role: "img", "aria-label": label })}
      className={s.root()}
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
        </>
      ) : (
        <>
          <div className={s.number()}>{number}</div>
          {prize && <Star className={s.star()} />}
          <div className={s.letter()}>{upper(letter)}</div>
          <div className={s.strip()}>
            <div aria-hidden="true" className={s.stripLetter()}>
              {upper(letter)}
            </div>
          </div>
        </>
      )}
    </Root>
  );
}

// The host knows the word, so a hidden tile shows its letter, dashed.
// Never on the TV.
function HostTile({
  slot,
  prize,
  chars,
  onPick,
}: {
  slot: Slot;
  prize: boolean;
  chars: string[];
  onPick?: () => void;
}) {
  const hidden = slot.letter === null;
  const letter = upper(slot.letter ?? chars[slot.index] ?? "");
  const pickable = hidden && onPick !== undefined;
  const s = hostTile({ hidden, prize, pickable });
  const label = [
    t(hidden ? "ui-word.hostHidden" : "ui-word.hostRevealed", { letter }),
    prize && t("ui-word.prize"),
  ]
    .filter(Boolean)
    .join(". ");

  const Root = pickable ? "button" : "div";

  return (
    <Root
      {...(pickable
        ? {
            type: "button",
            "aria-label": pickLabel(slot.number, prize),
            onClick: onPick,
          }
        : { role: "img", "aria-label": label })}
      className={s.root()}
    >
      <span className={s.number()}>{slot.number}</span>
      {prize && <Star className={s.star()} />}
      {letter}
    </Root>
  );
}

export function WordBoard(props: WordBoardProps) {
  const { tiles, prizePosition, onPick } = props;
  const pick = (slot: Slot) =>
    onPick && slot.letter === null ? () => onPick(slot.index) : undefined;
  const parts = split(tiles);

  if (props.look === "host") {
    // Same characters as mask() in the engine, so indexes line up.
    const chars = [...props.word.normalize("NFC")];
    return (
      <div
        role="group"
        aria-label={t("ui-word.board")}
        className="flex flex-wrap items-center gap-x-8 gap-y-3"
      >
        {parts.map((part, i) =>
          part.kind === "gap" ? (
            part.hyphen && (
              <div
                key={i}
                aria-hidden="true"
                className="-mx-5 font-letter text-[40px] leading-none text-brass-305"
              >
                -
              </div>
            )
          ) : (
            <div key={i} className="flex flex-none gap-2">
              {part.slots.map((slot) => (
                <HostTile
                  key={slot.index}
                  slot={slot}
                  prize={slot.index === prizePosition}
                  chars={chars}
                  onPick={pick(slot)}
                />
              ))}
            </div>
          ),
        )}
      </div>
    );
  }

  const lines = rows(parts);
  const zoom =
    lines.length === 1
      ? Math.min(1, (props.maxWidth ?? SLOT_WIDTH) / width(parts))
      : Math.min(
          1,
          (props.maxWidth ?? SLOT_WIDTH) / Math.max(...lines.map(width)),
          TWO_ROW_ZOOM,
        );
  const { guess } = props;
  let hiddenCount = 0;

  return (
    <div
      role="group"
      aria-label={t("ui-word.board")}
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
                className="w-[70px] flex-none text-center font-letter text-[96px] leading-none text-brass-305"
              >
                {part.hyphen && "-"}
              </div>
            ) : (
              <div key={i} className="flex flex-none">
                {part.slots.map((slot, j) => {
                  const k = slot.letter === null ? hiddenCount++ : -1;
                  return (
                    <div
                      key={slot.index}
                      className={j > 0 ? "-ml-[136px]" : undefined}
                    >
                      <StageTile
                        slot={slot}
                        prize={slot.index === prizePosition}
                        typed={
                          guess !== undefined && k >= 0 ? guess[k] : undefined
                        }
                        caret={guess !== undefined && k === guess.length}
                        onPick={guess === undefined ? pick(slot) : undefined}
                      />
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
