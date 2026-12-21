import { useLayoutEffect, useRef, useState } from "react";

import { key } from "../components/Alphabet/variants";
import { waitingOf } from "../components/StageFooter/wells";
import { valueIconsOf } from "../components/ValueIcons/icons";
import { StreakTray } from "../components/StreakTray/StreakTray";
import { WordBoard } from "../components/WordBoard/WordBoard";
import { tile } from "../components/WordBoard/variants";
import { letterWorth } from "../engine/letterWorth";
import { t } from "../i18n";
import type { AnimationProps } from ".";
import {
  BET_DROP,
  BET_TURN,
  FIRST_TILE_AT,
  letterCountsAt,
  letterSteps,
  POINTS_AFTER,
  pointsLandAt,
  RIGHT_SHOWS_AT,
  STAR_POINTS_AFTER,
  STAR_TURN_AFTER,
  TILE_GAP,
  WORD_SHAKES_AT,
  WRONG_SHOWS_AT,
} from "./anim-letter.timing";
import {
  BADGE_OUT,
  COUNT_UP,
  DROP,
  LETTER_LANDS_AT,
  PAID_DROP_AT,
  TOSS_LANDS,
} from "./anim-played-card.timing";
import {
  POINTS_FADE,
  POINTS_RISE,
  POINTS_WAVE,
} from "./anim-tile-points.timing";
import { Before, Over } from "./Before";
import {
  dropBet,
  dropCard,
  dropIcon,
  ease,
  GLIDE,
  LIFTED,
  moveHand,
  panelScore,
  partsRoot,
  placesChange,
  pointsIn,
  pointsOn,
  pointsOut,
  popBadge,
  reducedMotion,
  sayNo,
  SETTLED,
  stageParts,
  timeline,
  toLayer,
  tossIcon,
  type Box,
  type StageParts,
} from "./motion";

const { out, io, inn, back } = ease;

// WordBoard's, not exported there.
const starPoints =
  "50.0,44.0 59.4,67.1 84.2,68.9 65.2,84.9 71.2,109.1 50.0,96.0 28.8,109.1 34.8,84.9 15.8,68.9 40.6,67.1";

/** The middle of a closed tile's points badge and its text's size, in a full tile, and the text's size once it flies: from WordBoard and the chips below. */
const BADGE = { x: 71, y: 277, text: 52 };
const CHIP_TEXT = 84;

const isGap = (c: string | null) => c === " " || c === "-";

/** The real screen parts the scene moves or covers, found by their names. */
interface Parts extends StageParts {
  /** The active Double and the bet in the real hand. */
  pile?: Element;
  bet?: Element;
  key?: Box;
  clickable: boolean;
  score?: HTMLElement;
  scoreBox?: Box;
  gain?: HTMLElement;
  /** The bet's icon beside "Palavra vale". */
  betIcon?: Element;
  /** The real tray, and which of its diamonds, from 1, this letter fills. */
  tray?: { box: Box; w: number; diamond: number };
  count?: HTMLElement;
}

function measure(
  root: HTMLElement,
  { event, view }: Pick<AnimationProps, "event" | "view">,
): Parts {
  const main = partsRoot(root);
  if (
    !main ||
    (event.kind !== "letterRevealed" && event.kind !== "letterMissed")
  )
    return { clickable: false, early: [] };
  const named = (within: Element, role: string, label: string) =>
    [...within.querySelectorAll<HTMLElement>(`[role="${role}"]`)].find(
      (el) => el.getAttribute("aria-label") === label,
    );
  const hit = event.kind === "letterRevealed";
  const player = view.players.find((p) => p.id === event.player);
  // Every panel has a wrong-letter counter: look in the one with the player's name.
  const name = [...main.querySelectorAll("div")].find(
    (el) => !el.children.length && el.textContent === player?.name,
  );
  const max = view.settings.maxWrongLetters;
  const counterLabel =
    player && max !== null
      ? t("ui-player-panel.wrongLetters", {
          left: Math.max(0, max - player.wrongLetters),
          max,
        })
      : null;
  let panel: Element | null | undefined = name;
  while (panel && counterLabel && !named(panel, "img", counterLabel))
    panel = panel.parentElement;

  const keyEl = named(
    main,
    "img",
    t(hit ? "ui-alphabet.correct" : "ui-alphabet.wrong", {
      letter: event.letter,
    }),
  );
  const gain =
    player &&
    named(
      main,
      "img",
      t("ui-player-panel.roundPoints", { n: player.roundPoints }),
    );
  const score = gain?.previousElementSibling as HTMLElement | null | undefined;
  const streak = player?.streak ?? 0;
  const length = view.settings.streakLength;
  // The state already spent a full streak on its card, whose scene comes next.
  const spent = view.events.some(
    (e) =>
      e.kind === "cardEarned" &&
      e.source === "streak" &&
      e.player === event.player,
  );
  const tray =
    hit &&
    view.lastActionType !== "choosePosition" &&
    (streak > 0 || spent) &&
    named(
      main,
      "img",
      t("ui-streak-tray.label", { count: Math.min(streak, length), length }),
    );

  return {
    ...stageParts(main, root),
    pile: main.querySelector('[data-part="waiting-double"]') ?? undefined,
    bet: main.querySelector('[data-part="waiting-bet"]') ?? undefined,
    key: keyEl && toLayer(keyEl, root),
    clickable: !!named(main, "group", t("ui-alphabet.group"))?.querySelector(
      "button",
    ),
    gain: gain ?? undefined,
    score: score ?? undefined,
    scoreBox: score ? toLayer(score, root) : undefined,
    betIcon: main.querySelector('[data-part="icon-bet"]') ?? undefined,
    tray: tray
      ? {
          box: toLayer(tray, root),
          w: tray.offsetWidth,
          diamond: spent ? length : Math.min(streak, length),
        }
      : undefined,
    count:
      (panel && counterLabel
        ? named(panel, "img", counterLabel)?.querySelector("span")
        : null) ?? undefined,
  };
}

/**
 * A called letter: it drops onto its key, and either the word's tiles turn
 * over and send their points to the score, or the word says no. Scenes
 * "Letra certa", "Letra errada" and "Letra com estrela" of the design's animations.
 */
export default function LetterAnimation({
  event: liveEvent,
  view: liveView,
  before: liveBefore,
  onDone,
}: AnimationProps) {
  const root = useRef<HTMLDivElement>(null);
  // Frozen at mount: what the scene draws doesn't follow later views.
  const [{ event, view, before }] = useState(() => ({
    event: liveEvent,
    view: liveView,
    before: liveBefore,
  }));
  const hit = event.kind === "letterRevealed";
  const points = hit ? event.points : 0;
  const xRay = view.lastActionType === "choosePosition";
  // The round is over: the played cards already left the real hand, so the old
  // hand and row stay until the results cover them.
  const over = !view.turn;
  // The played cards that waited, and whether they leave with this letter: the
  // turn or the round ended. The round end covers them after an X-Ray that
  // scores nothing.
  const index =
    event.kind === "letterRevealed" || event.kind === "letterMissed"
      ? view.players.findIndex((p) => p.id === event.player)
      : -1;
  const { double: waited, bet: openBet } = waitingOf(before?.players[index]);
  const ends = points > 0 || !xRay;
  const used = ends && !!waited && !view.players[index]?.waitingDouble;
  const betUsed =
    ends && !!openBet && !view.players[index]?.waitingAllOrNothing;
  const stays = over && !!(waited || openBet);
  // Only the round's last letter ends it and still counts on the old row.
  const scores = stays && points > 0;
  // This letter, or X-Ray's, opened half of the word: the bet stops counting.
  const betDrops =
    openBet?.closed === false &&
    !!view.players[index]?.waitingAllOrNothing?.closed;
  // The old line stays only while the new one would tell: WordValue holds its
  // number, but not an icon that leaves nor a round that is over.
  const oldLine =
    over ||
    (!!before && valueIconsOf(view).length < valueIconsOf(before).length);
  const positions = hit ? event.positions : [];
  /** On the old word's closed tiles. */
  const worth = before ? letterWorth(before) : undefined;
  /** What they show again: this letter lifted the Curse. */
  const lifted =
    hit && before && worth === undefined ? letterWorth(view) : undefined;
  // A wrong letter that ends the turn: the stage's word has none left to go.
  const leaves = !hit && used && worth !== undefined;
  const [tiles, setTiles] = useState(() =>
    view.tiles.map((c, i) => (positions.includes(i) ? null : c)),
  );
  const [parts, setParts] = useState<Parts | null>(null);
  const [landed, setLanded] = useState(false);
  /** The old row's countdown shows the time the letter gave. */
  const [timed, setTimed] = useState(false);

  // Measure the real screen first, then draw the copies over it.
  useLayoutEffect(() => {
    if (reducedMotion()) onDone();
    else if (root.current) setParts(measure(root.current, { event, view }));
  }, [event, view, onDone]);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el || !parts) return;
    const part = (name: string) =>
      el.querySelector<HTMLElement>(`[data-part="${name}"]`);
    const { play, after, count, stop } = timeline("forwards");
    // For what goes back to the screen's own look while the scene still plays.
    const flash = timeline("none");
    // And for what keeps its old look until then.
    const open = timeline("backwards");
    const hold = (target: Element | null | undefined, at: number) =>
      play(target, [{ opacity: 0 }, { opacity: 0 }], at, 0);

    // Nothing else tells the result before the letter does
    const shows = hit ? RIGHT_SHOWS_AT : WRONG_SHOWS_AT;
    // When a played card leaves, the old hand waits for it, and so does the
    // old row, unless there's nothing to count.
    const gone = scores
      ? LETTER_LANDS_AT
      : used || betUsed
        ? shows + DROP
        : shows;
    // The row waits for the points too, to add them as they arrive.
    const lands =
      event.kind === "letterRevealed" && points > 0
        ? pointsLandAt(
            event.positions.length,
            event.prize && event.positions.at(-1) === view.prizePosition,
          )
        : shows;
    const rowShows = hit && !scores ? lands : gone;
    if (rowShows > shows && view.turn?.player === before?.turn?.player)
      after(shows, () => setTimed(true));
    if (before) {
      const hide = (
        target: Element | null | undefined,
        until: number,
        forGood = stays,
      ) =>
        // Not opacity: a click on a hidden card would open it and end the scene.
        (forGood ? play : flash.play)(
          target,
          [{ visibility: "hidden" }, { visibility: "hidden" }],
          0,
          until,
        );
      for (const target of parts.early) hide(target, gone);
      hide(parts.row, rowShows);
      if (oldLine) hide(parts.infoLine, gone, over);
      hide(part("tray"), rowShows);
      if (!stays) {
        hold(part("before-players"), rowShows);
        // Once the round is over, only the old line stays. The row has its own time.
        for (const old of part("before")?.children ?? [])
          if (
            !old.matches('[data-part="before-players"]') &&
            (!over || !old.matches('[data-part="before-info"]'))
          )
            hold(old, gone);
      }
    }
    // Cards this letter earned can need new places, open before they arrive.
    const old = before?.players[index]?.hand.length ?? 0;
    const held = view.players[index]?.hand.length ?? 0;
    const main = partsRoot(el);
    const waiting = waitingOf(view.players[index]);
    const hand = {
      index: held - 1,
      change: "in",
      held,
      cards: held - old,
      // A bet that drops meanwhile starts from its lift.
      waiting: betDrops ? { ...waiting, bet: openBet } : waiting,
    } as const;
    if (before && main && held > old && placesChange(hand))
      moveHand(flash.play, main, el, hand, gone, GLIDE);
    if (betDrops) {
      const at = letterCountsAt(hit ? event.positions.length : 1);
      dropBet(open.play, parts.bet, at, BET_DROP);
      open.play(
        parts.bet?.querySelector('[data-part="double-badge"]'),
        [
          { visibility: "visible", opacity: 1, scale: 1 },
          { visibility: "visible", opacity: 0, scale: 0.4 },
        ],
        at,
        BADGE_OUT,
        inn,
      );
      const turned = (deg: number) => `perspective(400px) rotateY(${deg}deg)`;
      const gold = "var(--color-gold-260)";
      open.play(
        parts.betIcon,
        [
          { color: gold, transform: turned(0) },
          { color: gold, transform: turned(90), offset: 0.5 },
          { transform: turned(-90), offset: 0.5 },
          { transform: turned(0) },
        ],
        at,
        BET_TURN,
        io,
      );
    }
    // The score the points fly to, and that bumps: the old row's while it shows.
    const copied = panelScore(part("before-players"), index);

    /** A played card is lost: it drops out of the old hand, with its icon. */
    const drops = (place: "waiting" | "bet", at: number) => {
      dropIcon(play, part(`icon-${place}`), at);
      if (place === "waiting") dropCard(play, part("waiting-double"), at);
      else
        dropCard(
          play,
          part("waiting-bet"),
          at,
          openBet?.closed ? SETTLED : LIFTED,
        );
    };

    // The letter drops onto its key
    play(
      part("token"),
      [
        { scale: 1.9, opacity: 0 },
        { scale: 1, opacity: 1 },
      ],
      0.4,
      0.28,
      inn,
    );
    hold(part("cover"), 0.68);
    // The real key under it already shows the letter
    play(
      part("token"),
      [{ opacity: 1 }, { opacity: 0 }],
      event.kind === "letterRevealed" && event.prize ? 2 : 1.8,
      0.5,
      io,
    );

    let end = 3;
    if (event.kind === "letterRevealed") {
      play(
        part("ring"),
        [
          { scale: 0.24, opacity: 0.9 },
          { scale: 0.24 * 1.35, opacity: 0 },
        ],
        0.68,
        0.45,
        out,
      );
      hold(parts.board, 0);

      const n = event.positions.length;
      const share = event.points / n;
      const whole = Number.isInteger(share);
      const copy = part("board");
      const opened: Element[] = [];
      const copyTiles = copy ? [...copy.querySelectorAll('[role="img"]')] : [];
      const sc = copied ? toLayer(copied, el) : parts.scoreBox;
      if (scores && copied?.firstChild) {
        if (used) {
          const at = LETTER_LANDS_AT - TOSS_LANDS;
          tossIcon(play, part("icon-waiting"), copied, el, at);
          dropCard(play, part("waiting-double"), at + PAID_DROP_AT);
        }
        count(
          copied.firstChild,
          before!.players[index]!.score,
          view.players[index]!.score,
          LETTER_LANDS_AT,
          COUNT_UP,
        );
      } else if (used) drops("waiting", shows);
      // In gold when it was open: the round is over, so it doesn't turn grey.
      if (betUsed) drops("bet", letterCountsAt(n));

      let popped = points === 0 || !waited;
      event.positions.forEach((position, j) => {
        const t = FIRST_TILE_AT + TILE_GAP * j;
        const k = view.tiles.slice(0, position).filter((c) => !isGap(c)).length;
        const face = copyTiles[k];
        if (!face) return;
        const box = toLayer(face, el);
        const z = box.w / 278;
        const floats = event.prize && position === view.prizePosition;
        // The star's own beats in the reference
        const b = floats
          ? {
              turn: STAR_TURN_AFTER,
              drop: 0.32,
              show: 0.5,
              fly: 0.9,
              flyFor: 0.45,
              gone: 1.35,
              bump: STAR_POINTS_AFTER,
            }
          : {
              turn: 0,
              drop: 0.3,
              show: 0.45,
              fly: 0.85,
              flyFor: 0.5,
              gone: 1.3,
              bump: POINTS_AFTER,
            };

        // The tile lifts, turns over and drops back
        const wrapper = face.parentElement;
        play(
          wrapper,
          [{ translate: "0 0" }, { translate: "0 -34px" }],
          t,
          0.25,
          out,
        );
        play(
          wrapper,
          [
            { transform: "perspective(1400px) rotateY(0deg)" },
            { offset: 0.5, transform: "perspective(1400px) rotateY(90deg)" },
            { offset: 0.5, transform: "perspective(1400px) rotateY(-90deg)" },
            { transform: "perspective(1400px) rotateY(0deg)" },
          ],
          t + b.turn,
          0.5,
          io,
        );
        // Edge-on, so the new face never shows mirrored
        after(t + b.turn + 0.25, () =>
          setTiles((now) =>
            now.map((c, i) => (i === position ? (view.tiles[i] ?? null) : c)),
          ),
        );
        play(
          wrapper,
          [{ translate: "0 -34px" }, { translate: "0 0" }],
          t + b.drop,
          0.3,
          io,
        );

        const badges = pointsOn(face);
        opened.push(...badges);
        // The number takes over from its badge. With no points, the badge
        // turns away with the tile.
        const rises = badges.length > 0 && worth !== undefined && points > 0;
        if (rises)
          for (const badge of badges)
            play(
              badge,
              [{ opacity: 1 }, { opacity: 0 }],
              t + b.turn,
              POINTS_FADE,
            );

        // The star comes loose and floats above its tile
        if (floats) {
          hold(face.querySelector("polygon"), t);
          const star = part("star");
          // Centred on the tile's oval, as big as its star
          if (star)
            Object.assign(star.style, {
              left: `${box.x + (139 - 75) * z}px`,
              top: `${box.y + (166 - 75) * z}px`,
              width: `${150 * z}px`,
              height: `${150 * z}px`,
            });
          play(star, [{ opacity: 1 }, { opacity: 1 }], t, 0);
          play(
            star,
            [
              { translate: "0 0", scale: 1, rotate: "0deg" },
              {
                translate: `${-55 * z}px ${-209 * z}px`,
                scale: 1.12,
                rotate: "72deg",
              },
            ],
            t + 0.02,
            0.5,
            out,
          );
          play(
            star,
            [
              { translate: `${-55 * z}px ${-209 * z}px` },
              { translate: `${-55 * z}px ${-199 * z}px` },
            ],
            t + 0.52,
            0.5,
            io,
          );
        }

        // Its points fly to the score
        if (!whole && j < n - 1) return;
        // A Double that stays shows, once, that it doubled them.
        if (!popped) popBadge(flash.play, parts.pile, t + b.show);
        popped = true;
        const chip = part(`chip-${j}`);
        // The star's chip sits one tile to the left, below the star
        const [cx, cy] = floats ? [-78, -53] : [70, -113];
        if (chip) {
          chip.style.left = `${box.x + cx * z}px`;
          chip.style.top = `${box.y + cy * z}px`;
        }
        if (rises)
          play(
            chip,
            [
              {
                translate: `${(BADGE.x - cx) * z}px ${(BADGE.y - cy) * z}px`,
                scale: (BADGE.text / CHIP_TEXT) * z,
                opacity: 1,
              },
              { translate: "0 0", scale: 1, opacity: 1 },
            ],
            t + b.turn,
            POINTS_RISE,
            io,
          );
        else
          play(
            chip,
            [
              { scale: 0.6, opacity: 0 },
              { scale: 1, opacity: 1 },
            ],
            t + b.show,
            0.2,
            back,
          );
        if (event.points === 0 || !sc || !chip) {
          play(chip, [{ opacity: 1 }, { opacity: 0 }], t + b.fly, 0.3);
          return;
        }
        const from = toLayer(chip, el);
        play(
          chip,
          [
            { translate: "0 0", scale: 1 },
            {
              translate: `${sc.x + sc.w / 2 - from.x}px ${sc.y + sc.h / 2 - from.y}px`,
              scale: 0.55,
            },
          ],
          t + b.fly,
          b.flyFor,
          io,
        );
        play(chip, [{ opacity: 1 }, { opacity: 0 }], t + b.gone, 0.06);
        for (const score of [copied, parts.score])
          play(score, [{ scale: 1.35 }, { scale: 1 }], t + b.bump, 0.25, out);
        play(
          parts.gain,
          [{ scale: 1.25 }, { scale: 1 }],
          t + b.bump,
          0.25,
          out,
        );
      });

      // The streak gains a diamond
      const { diamondAt: g, length } = letterSteps(n, event.prize);
      if (parts.tray) {
        const diamonds = part("tray")?.querySelectorAll(
          '[data-part="diamond"]',
        );
        after(g, () => setLanded(true));
        play(
          diamonds?.[parts.tray.diamond - 1],
          [{ scale: 2 }, { scale: 1 }],
          g,
          0.3,
          out,
        );
      }
      end = length;
      if (lifted !== undefined) {
        for (const badge of opened) hold(badge, 0);
        pointsIn(
          open.play,
          pointsOn(copy).filter((badge) => !opened.includes(badge)),
          end - POINTS_WAVE,
        );
      }
    } else {
      if (used) drops("waiting", shows);
      if (betUsed) drops("bet", shows);
      // The word says no
      const copy = part("board");
      if (copy) {
        hold(parts.board, 0);
        pointsOut(play, pointsOn(copy), shows);
      }
      sayNo(play, copy ?? parts.board, WORD_SHAKES_AT);
      // One chance less
      play(parts.count, [{ scale: 1.7 }, { scale: 1 }], 1.3, 0.35, out);
      flash.play(
        parts.count,
        [
          { color: "var(--color-wrong-245)" },
          { color: "var(--color-wrong-245)" },
        ],
        1.3,
        0.9,
      );
    }
    after(end, onDone);
    return () => {
      stop();
      flash.stop();
      open.stop();
    };
  }, [
    parts,
    event,
    view,
    before,
    onDone,
    hit,
    xRay,
    index,
    points,
    waited,
    betDrops,
    openBet,
    used,
    betUsed,
    scores,
    stays,
    over,
    oldLine,
    worth,
    lifted,
  ]);

  const chips =
    event.kind === "letterRevealed"
      ? event.positions.map((_, j) => {
          const share = event.points / event.positions.length;
          const whole = Number.isInteger(share);
          if (!whole && j < event.positions.length - 1) return null;
          return (
            <div
              key={j}
              data-part={`chip-${j}`}
              className="absolute flex size-0 items-center justify-center opacity-0"
            >
              <div className="font-ui text-[84px] leading-[90px] font-bold whitespace-nowrap text-gold-260 text-shadow-title">
                +{whole ? share : event.points}
              </div>
            </div>
          );
        })
      : null;

  return (
    <div ref={root} className="absolute inset-0">
      {(hit || leaves) && parts?.board && parts.boardBox && (
        <div
          data-part="board"
          className="absolute"
          style={{ left: parts.boardBox.x, top: parts.boardBox.y }}
        >
          <WordBoard
            look="stage"
            tiles={tiles}
            prizePosition={view.prizePosition}
            maxWidth={parts.boardBox.w}
            points={worth ?? lifted}
          />
        </div>
      )}
      {/* Over the word, which a Double that scores crosses */}
      {before && parts && (
        <Before
          view={before}
          after={view}
          turnTimer={timed ? view.turnTimer : undefined}
          parts={oldLine ? parts : { ...parts, info: undefined }}
        />
      )}
      {parts?.key && (
        <>
          <Over box={parts.key} w={66}>
            <div
              data-part="cover"
              className={key({
                size: "stage",
                state: "unused",
                clickable: parts.clickable,
              })}
            >
              {event.kind === "letterRevealed" || event.kind === "letterMissed"
                ? event.letter
                : null}
            </div>
          </Over>
          <Over box={parts.key} w={66}>
            <div
              data-part="token"
              className={`${key({ size: "stage", state: hit ? "correct" : "wrong" })} opacity-0`}
            >
              {event.kind === "letterRevealed" || event.kind === "letterMissed"
                ? event.letter
                : null}
            </div>
          </Over>
          {hit && (
            <div
              data-part="ring"
              className="absolute h-[504px] w-[372px] rounded-[44px] border-8 border-gold-260 opacity-0"
              style={{
                left: parts.key.x + parts.key.w / 2 - 186,
                top: parts.key.y + parts.key.h / 2 - 252,
              }}
            />
          )}
        </>
      )}
      {/* Over the real one, which already counts this letter or, full, was spent on its card */}
      {parts?.tray && (
        <Over box={parts.tray.box} w={parts.tray.w}>
          <div data-part="tray" className="flex">
            <StreakTray
              streak={parts.tray.diamond - (landed ? 0 : 1)}
              length={view.settings.streakLength}
            />
          </div>
        </Over>
      )}
      {hit && event.prize && (
        <svg
          data-part="star"
          aria-hidden="true"
          viewBox="0 26.5 100 100"
          className={`absolute opacity-0 ${tile({ state: "hiddenPrize" }).oval()}`}
        >
          <polygon points={starPoints} strokeWidth={5} strokeLinejoin="round" />
        </svg>
      )}
      {chips}
    </div>
  );
}
