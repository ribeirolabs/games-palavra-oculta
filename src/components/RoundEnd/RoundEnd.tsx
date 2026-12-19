import type { PlayerId, RoundEnd as RoundEndKind } from "../../engine/types";
import { t } from "../../i18n";
import { Pedestal } from "../Pedestal/Pedestal";
import { LETTER_POINTS, TWO_ROW_ZOOM, wraps } from "../WordBoard/rows";
import { WordBoard } from "../WordBoard/WordBoard";
import { roundEnd } from "./variants";

export interface RoundEndPlayer {
  id: PlayerId;
  name: string;
  score: number;
  /** Points this round: `PublicPlayer.roundPoints`. */
  roundPoints: number;
}

export interface RoundEndProps {
  /** The round just played: `view.roundNumber`. */
  round: number;
  /** `phase.end` of the `roundEnd` phase. `by` is the guesser, or who found the last letter of a completed word. */
  end: RoundEndKind;
  /** `view.tiles`: every letter is shown at round end. */
  tiles: (string | null)[];
  /** `phase.revealed`: turned over by the round's end, drawn raised. Missing draws the word flat. */
  revealed?: number[];
  prizePosition: number | null;
  /** In turn order (`view.players`). */
  players: RoundEndPlayer[];
  /** Who gets the last-place card before the next round: `view.afterRound.lastPlace`. Empty for none. */
  lastPlace: PlayerId[];
  /** The podium comes next instead of another round: `view.afterRound.podium`. */
  podium: boolean;
}

const COLUMN = 252;
const GAP = 20;
const MAX_WIDTH = 1720;
const WORD_ZOOM = 0.74;
// Two rows: the board zooms itself to the stage's size. After a guess it
// keeps that size; the kinds with a detail line take 0.466 in all to fit
// above the pedestal names (design's answer to ui-round-end-raised).
const WRAPPED_ZOOM = 0.466 / TWO_ROW_ZOOM;

// ponytail: scattered diamonds like Podium's, copied because the two tasks ran
// in parallel; share them in a later cleanup.
const diamonds: [d: string, fill: string, opacity: number][] = [
  ["M343 172L349 184 343 196 338 184z", "fill-brass-300", 0.4],
  ["M367 275L371 281 367 287 363 281z", "fill-gold-145", 0.18],
  ["M1712 325L1716 333 1712 341 1709 333z", "fill-gold-145", 0.28],
  ["M189 267L197 275 189 283 181 275z", "fill-gold-145", 0.4],
  ["M226 56L233 63 226 70 219 63z", "fill-brass-300", 0.4],
  ["M1626 88L1631 95 1626 102 1621 95z", "fill-brass-300", 0.18],
  ["M119 392L122 400 119 408 115 400z", "fill-brass-300", 0.28],
  ["M1875 324L1881 333 1875 342 1869 333z", "fill-gold-260", 0.18],
  ["M350 382L354 389 350 396 347 389z", "fill-gold-145", 0.4],
  ["M265 301L271 310 265 319 259 310z", "fill-gold-260", 0.18],
  ["M1676 461L1680 470 1676 479 1672 470z", "fill-gold-260", 0.18],
  ["M301 49L304 57 301 65 297 57z", "fill-gold-145", 0.4],
  ["M1642 404L1647 410 1642 416 1638 410z", "fill-gold-510", 0.18],
  ["M1696 512L1704 520 1696 528 1688 520z", "fill-brass-300", 0.28],
  ["M1800 61L1803 69 1800 77 1796 69z", "fill-gold-260", 0.28],
  ["M1694 90L1698 98 1694 106 1691 98z", "fill-gold-260", 0.4],
  ["M1655 315L1662 322 1655 329 1648 322z", "fill-gold-260", 0.4],
  ["M1724 257L1730 263 1724 269 1718 263z", "fill-gold-260", 0.4],
];

/** 1 plus the number of players with more points: 52, 52, 33 → 1, 1, 3. */
const rank = (scores: number[], score: number) =>
  1 + scores.filter((s) => s > score).length;

function FreeCard() {
  return (
    <span
      role="img"
      aria-label={t("ui-round-end.freeCard")}
      className={roundEnd().freeCard()}
    >
      <svg aria-hidden="true" viewBox="0 0 40 40" className="size-[25px]">
        <path className="fill-gold-525" d="M20 0L40 20 20 40 0 20z" />
        <path className="fill-gold-145" d="M20 4V20H4z" />
        <path className="fill-gold-260" d="M20 4L36 20H20z" />
        <path className="fill-gold-375" d="M4 20H20V36z" />
        <path className="fill-gold-510" d="M20 20H36L20 36z" />
        <path className="fill-gold-215" d="M20 11L29 20 20 29 11 20z" />
      </svg>
    </span>
  );
}

/** Places gained (positive) or lost (negative) this round. */
function RankChange({ change }: { change: number }) {
  const s = roundEnd();
  const up = change > 0;
  const n = Math.abs(change);
  return (
    <span
      role="img"
      aria-label={t(up ? "ui-round-end.up" : "ui-round-end.down", { n })}
      className={up ? s.up() : s.down()}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 20 16"
        className="h-[22px] w-[25px] fill-current"
      >
        <path d={up ? "M10 0L20 16H0z" : "M0 0H20L10 16z"} />
      </svg>
      {n}
    </span>
  );
}

/** The end of a round, a 1920×1080 canvas for `Stage`'s overlay. */
export function RoundEnd({
  round,
  end,
  tiles,
  revealed,
  prizePosition,
  players,
  lastPlace,
  podium,
}: RoundEndProps) {
  // `by` may have left the game; the lines then read without a name.
  const byName =
    end.kind === "nobody"
      ? undefined
      : players.find((p) => p.id === end.by)?.name;

  const title =
    end.kind === "guessed"
      ? byName === undefined
        ? t("ui-round-end.guessedNoName")
        : t("ui-round-end.guessed", { name: byName })
      : t(`ui-round-end.${end.kind}`);
  const wrapped = wraps(tiles);
  const s = roundEnd({
    kind: end.kind,
    // ponytail: a character count stands in for measuring the text; 32 fits at 96 px.
    long: title.length > 32,
    wrapped,
  });
  const wordZoom = !wrapped
    ? WORD_ZOOM
    : end.kind === "guessed"
      ? 1
      : WRAPPED_ZOOM;
  const detail =
    end.kind === "nobody"
      ? t("ui-round-end.nobodyDetail")
      : end.kind === "completed"
        ? byName === undefined
          ? t("ui-round-end.completedDetailNoName")
          : t("ui-round-end.completedDetail", { name: byName })
        : null;

  const scores = players.map((p) => p.score);
  const before = players.map((p) => p.score - p.roundPoints);
  const topScore = Math.max(...scores);
  // Array.prototype.sort is stable, so ties stay in turn order.
  const row = players
    .map((p) => ({
      ...p,
      change: rank(before, p.score - p.roundPoints) - rank(scores, p.score),
    }))
    .sort((a, b) => b.score - a.score);
  const natural = row.length * COLUMN + (row.length - 1) * GAP;
  const zoom = Math.min(1, MAX_WIDTH / natural);

  const lastNames = players
    .filter((p) => lastPlace.includes(p.id))
    .map((p) => p.name);
  // One name formats as itself.
  const names = new Intl.ListFormat("pt-BR", { type: "conjunction" }).format(
    lastNames,
  );
  const last =
    lastNames.length === 0
      ? null
      : lastNames.length === 1
        ? t("ui-round-end.lastPlace", { name: names })
        : t("ui-round-end.lastPlaceTie", { names });

  return (
    <div className={s.root()}>
      <div aria-hidden="true" className={s.light()}>
        <div className={s.glow()} />
        <div className={s.rays()} />
      </div>
      {end.kind === "guessed" && (
        <svg
          aria-hidden="true"
          viewBox="0 0 1920 1080"
          preserveAspectRatio="xMidYMin meet"
          className="absolute inset-0 size-full"
        >
          {diamonds.map(([d, fill, opacity]) => (
            <path key={d} d={d} className={fill} opacity={opacity} />
          ))}
        </svg>
      )}
      <div className={s.header()}>
        <div className={s.round()}>{t("ui-round-end.round", { round })}</div>
        <h2 className={s.title()}>{title}</h2>
        {detail && <div className={s.detail()}>{detail}</div>}
      </div>
      <div className={s.word()}>
        {/* Kept even at zoom 1: anim-round-end finds the word's box through it. */}
        <div style={{ zoom: wordZoom }}>
          <WordBoard
            look="stage"
            tiles={tiles}
            prizePosition={prizePosition}
            maxWidth={MAX_WIDTH / wordZoom}
            raised={revealed}
            points={end.kind === "guessed" ? LETTER_POINTS : undefined}
          />
        </div>
      </div>
      <div className={s.row()}>
        <div className={s.pedestals()} style={{ zoom }}>
          {row.map((p) => {
            const free = lastPlace.includes(p.id);
            const badge =
              free || p.change !== 0 ? (
                <span className="flex items-center gap-3.5">
                  {p.change !== 0 && <RankChange change={p.change} />}
                  {free && <FreeCard />}
                </span>
              ) : undefined;
            const guesser = end.kind === "guessed" && p.id === end.by;
            return (
              <div key={p.id} style={{ width: COLUMN }}>
                <Pedestal
                  name={p.name}
                  score={p.score}
                  topScore={topScore}
                  size="round"
                  medal={guesser ? "gold" : undefined}
                  gain={guesser ? p.roundPoints : undefined}
                  badge={badge}
                />
              </div>
            );
          })}
        </div>
      </div>
      <div className={s.bar()}>
        <span className={s.barNext()}>
          {podium
            ? t("ui-round-end.podiumNext")
            : t("ui-round-end.nextRound", { round: round + 1 })}
        </span>
        {last && (
          <>
            <span className="sr-only">. </span>
            <svg
              aria-hidden="true"
              viewBox="0 0 18 18"
              className="size-4.5 fill-brass-470"
            >
              <path d="M9 0l9 9-9 9-9-9z" />
            </svg>
            <span className={s.barLast()}>{last}</span>
          </>
        )}
      </div>
    </div>
  );
}
