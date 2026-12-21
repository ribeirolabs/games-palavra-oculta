import { useLayoutEffect, useRef, useState } from "react";

import { waitingOf } from "../components/StageFooter/wells";
import type { ValueIcon } from "../components/ValueIcons/icons";
import { WordBoard } from "../components/WordBoard/WordBoard";
import { letterWorth } from "../engine/letterWorth";
import type { PublicView } from "../engine/types";
import type { AnimationProps } from ".";
import { HAND_SLIDE } from "./anim-card-play.timing";
import {
  BADGE_AT,
  BADGE_POP,
  BUMP,
  BUMP_AT,
  BUMP_DOWN,
  BUMP_UP,
  CLOSE_GAP,
  COVER,
  endedSeconds,
  FLIGHT,
  GILD,
  GILD_AT,
  LAG,
  LANDS_AT,
  LIFT,
  PAID_DROP_AT,
  PAYS_NEXT,
  PLAYED,
  SECOND,
  TOSS_LANDS,
  WIPE,
  WIPED,
} from "./anim-played-card.timing";
import { LANDED_AT } from "./card-details.timing";
import { Before } from "./Before";
import { FlyingIcon } from "./FlyingIcon";
import {
  artOf,
  centre,
  detailsBox,
  dropCard,
  dropIcon,
  ease,
  leftFrom,
  LIFTED,
  moveHand,
  panelScore,
  partsRoot,
  pointsChange,
  pointsIn,
  pointsOn,
  pointsOut,
  reducedMotion,
  sayNo,
  SETTLED,
  shake,
  SHAKE,
  stageParts,
  timeline,
  tossIcon,
  toLayer,
  track,
  type Box,
  type HandChange,
  type Play,
  type StageParts,
  type Step,
} from "./motion";

const { out, io, inn, back } = ease;

/** The word as it was before the action, over the stage's own. */
export function OldWord({
  view,
  box,
  points,
}: {
  view: PublicView;
  box: Box;
  points: number | undefined;
}) {
  return (
    <div
      data-part="board"
      className="absolute"
      style={{ left: box.x, top: box.y }}
    >
      <WordBoard
        look="stage"
        tiles={view.tiles}
        prizePosition={view.prizePosition}
        maxWidth={box.w}
        points={points}
      />
    </div>
  );
}

/**
 * A played Dobro or Tudo ou nada lifts out of its well, and its icon flies from
 * its art to its place beside "Palavra vale". `WordValue` counts the number up
 * from there. Another Dobro slides in behind the first, and its icon flies into
 * the first one's. From its open details, the card lands there first, already
 * lifted, and all but the hand's gap waits for it.
 */
function Played({ event, before: liveBefore, onDone }: AnimationProps) {
  const root = useRef<HTMLDivElement>(null);
  // Frozen at mount: what the scene draws doesn't follow later views.
  const [scene] = useState(() => {
    const isDouble = event.kind === "doublePlayed";
    if (!isDouble && event.kind !== "allOrNothingPlayed") return null;
    const player = liveBefore?.players.find((p) => p.id === event.player);
    if (!liveBefore || !player) return null;
    const card = isDouble ? "double" : "all-or-nothing";
    const icon: ValueIcon = isDouble
      ? { place: "waiting", times: 2 }
      : { place: "bet", closed: false };
    const hand: HandChange = {
      index: player.hand.findIndex((c) => !c.faceDown && c.card === card),
      change: "out",
      held: player.hand.length - 1,
      waiting: waitingOf(player),
    };
    const second = isDouble && player.waitingDouble !== null;
    /** On the closed tiles, until another Double lands. */
    const points = second ? letterWorth(liveBefore) : undefined;
    return {
      before: liveBefore,
      player: player.id,
      card,
      icon,
      hand,
      second,
      points,
    } as const;
  });
  const [boxes, setBoxes] = useState<{
    info: Box;
    board?: Box;
    from: Box;
    to: Box;
    /** Seconds until the card is in its place, when it comes from its details. */
    landing: number;
  } | null>(null);

  // Measure the real screen first, then draw the copies over it.
  useLayoutEffect(() => {
    const layer = root.current;
    const main = partsRoot(layer);
    if (reducedMotion() || !scene || !layer || !main) return onDone();
    const { icon, hand, second } = scene;
    const landing = detailsBox(scene.player, scene.card) ? LANDED_AT : 0;
    const { info, boardBox: board } = stageParts(main, layer);
    const mark = main.querySelector(`[data-part="icon-${icon.place}"]`);
    const card = pileOf(main, icon)?.firstElementChild;
    // The first one stays in the well it was held in, lifted.
    const from =
      second && !landing
        ? leftFrom(main, layer, hand.index, hand.held, hand.waiting)
        : card && toLayer(card, layer);
    if (!info || !mark || !from) return onDone();
    // Beside the number at its own size, which an earlier count may still hold large.
    const worth = mark.closest<HTMLElement>('[data-part="worth"]')!.style;
    const grow = worth.getPropertyValue("--grow");
    worth.setProperty("--grow", "1");
    setBoxes({
      info,
      board,
      from: artOf(from),
      to: toLayer(mark, layer),
      landing,
    });
    worth.setProperty("--grow", grow);
  }, [scene, onDone]);

  useLayoutEffect(() => {
    const layer = root.current;
    const main = partsRoot(layer);
    if (!layer || !main || !scene || !boxes) return;
    const { play: playAt, after, stop } = timeline();
    const { landing } = boxes;
    const play: Play = (el, frames, at, ...rest) =>
      playAt(el, frames, landing + at, ...rest);
    const { icon, hand, second } = scene;
    const pile = pileOf(main, icon);

    // The others close the gap, and grow from a hand of four or five.
    if (second) moveHand(playAt, main, layer, hand, 0, HAND_SLIDE);
    // From its details, CardDetailsMotion brings it, already lifted.
    if (!landing)
      play(
        second ? pile?.firstElementChild : pile,
        [
          { translate: second ? "-16px 14px" : `0 ${LIFTED}px` },
          { translate: "0 0" },
        ],
        0,
        second ? SECOND : LIFT,
        out,
      );
    // The second's "×4" is already there, in place of "×2": it pops at once, or
    // stays out until the card lands.
    play(
      pile?.querySelector('[data-part="double-badge"]'),
      [
        { scale: second ? 0.6 : 0.4, opacity: second && !landing ? 1 : 0 },
        { scale: 1, opacity: 1 },
      ],
      second || landing ? 0 : BADGE_AT,
      BADGE_POP,
      back,
    );

    const across = layer.querySelector('[data-part="flying-icon"]');
    const down = across?.firstElementChild;
    const art = down?.firstElementChild;
    // It rides up with the card, so its art is never drawn twice.
    if (!second && !landing)
      play(
        across,
        [{ transform: `translateY(${LIFTED}px)` }, { transform: "none" }],
        0,
        LIFT,
        out,
      );
    const [a, b] = [centre(boxes.from), centre(boxes.to)];
    // The longer way round the number: beside it first, when it comes from the left.
    const [acrossAt, downAt] = a.x < b.x ? [0, LAG] : [LAG, 0];
    play(
      across,
      [{ translate: `${a.x - b.x}px 0` }, { translate: "0 0" }],
      acrossAt,
      FLIGHT,
      io,
    );
    play(
      down,
      [{ translate: `0 ${a.y - b.y}px` }, { translate: "0 0" }],
      downAt,
      FLIGHT,
      io,
    );
    play(
      art,
      [{ scale: boxes.from.w / boxes.to.w }, { scale: 1 }],
      0,
      LANDS_AT,
      io,
    );
    play(art, [{ color: "var(--color-advantage-icon)" }, {}], GILD_AT, GILD);
    play(
      art?.querySelector('[data-part="icon-ground"]'),
      [{ opacity: 0 }, { opacity: 1 }],
      0,
      COVER,
    );

    // The copies give way to the real ones in the same frame. Opacity, not
    // visibility: the real ones can still be clicked.
    const mark = main.querySelector(`[data-part="icon-${icon.place}"]`);
    const { infoLine, board } = stageParts(main, layer);
    const oldWord = layer.querySelector('[data-part="board"]');
    for (const real of [second ? infoLine : mark, oldWord && board])
      play(real, [{ opacity: 0 }, { opacity: 1 }], LANDS_AT, 0);
    for (const copy of [layer.querySelector('[data-part="before"]'), oldWord])
      play(copy, [{ opacity: 1 }, { opacity: 0 }], LANDS_AT, 0);
    // The icon isn't there before its card.
    track(play, across, { opacity: landing ? 0 : 1 }, [
      [0, 0, { opacity: 1 }],
      [LANDS_AT, 0, { opacity: 0 }],
    ]);
    if (oldWord) pointsChange(play, pointsOn(board), LANDS_AT);
    // Never stopped: the last ones land a little after this scene ends.
    else if (icon.place === "waiting")
      pointsIn(timeline("backwards").play, pointsOn(board), landing + LANDS_AT);
    // On both, so the real one takes over in the middle of it.
    for (const el of [across, mark])
      track(play, el, { scale: 1 }, [
        [BUMP_AT, BUMP_UP, { scale: 1.22 }, out],
        [BUMP_AT + BUMP_UP, BUMP_DOWN, { scale: 1 }, io],
      ]);
    after(landing + PLAYED, onDone);
    return stop;
  }, [scene, boxes, onDone]);

  return (
    <div ref={root} className="absolute inset-0">
      {scene && boxes && (
        <>
          {scene.points !== undefined && boxes.board && (
            <OldWord
              view={scene.before}
              box={boxes.board}
              points={scene.points}
            />
          )}
          {scene.second && (
            // The old line, with "×2" in the icon until the second one lands.
            <Before
              view={scene.before}
              parts={{ info: boxes.info, early: [] }}
            />
          )}
          <FlyingIcon icon={scene.icon} box={boxes.to} />
        </>
      )}
    </div>
  );
}

/**
 * A played card ends outside a letter: its icon is tossed to the score when it
 * pays, or drops with the card when it is lost. The bet's event plays a Double
 * that ends with it too. One that ends with a letter plays inside anim-letter.
 */
function Ended({
  event: liveEvent,
  view,
  before,
  onDone,
  typed,
}: AnimationProps) {
  const root = useRef<HTMLDivElement>(null);
  // Frozen at mount: what the scene draws doesn't follow later views.
  const [scene] = useState(() => {
    const event = liveEvent;
    if (event.kind !== "allOrNothingEnded" && event.kind !== "doubleEnded")
      return null;
    const length = endedSeconds(event, view.events);
    const index = before?.players.findIndex((p) => p.id === event.player) ?? -1;
    if (!before || index < 0 || length === 0) return null;
    const double = view.events.find((e) => e.kind === "doubleEnded");
    const bet = event.kind === "allOrNothingEnded" ? event.outcome : null;
    const points = typed ? undefined : letterWorth(before);
    return { before, view, index, length, double, bet, points };
  });
  const [parts, setParts] = useState<StageParts | null>(null);

  // Measure the real screen first, then draw the copies over it.
  useLayoutEffect(() => {
    const main = partsRoot(root.current);
    if (reducedMotion() || !main || !scene) onDone();
    else if (root.current) setParts(stageParts(main, root.current));
  }, [scene, onDone]);

  useLayoutEffect(() => {
    const layer = root.current;
    if (!layer || !parts || !scene) return;
    const { play, after, count, stop } = timeline();
    const { before, view, index, length, double, bet } = scene;
    // Until the scene unmounts, so nothing shows between it and the next one
    for (const part of [parts.row, parts.infoLine, parts.board, ...parts.early])
      play(part, [{ visibility: "hidden" }, { visibility: "hidden" }], 0, 0);

    const copy = (part: string) => layer.querySelector(`[data-part="${part}"]`);
    const score = panelScore(layer, index);
    const betLift = before.players[index]!.waitingAllOrNothing?.closed
      ? SETTLED
      : LIFTED;
    const bumps: number[] = [];
    const pays = (icon: string, card: string, at: number, lift?: number) => {
      if (score) tossIcon(play, copy(icon), score, layer, at);
      dropCard(play, copy(card), at + PAID_DROP_AT, lift);
      bumps.push(at + TOSS_LANDS);
    };
    const drops = (icon: string, card: string, at: number, lift?: number) => {
      dropIcon(play, copy(icon), at);
      dropCard(play, copy(card), at, lift);
    };

    if (bet === "paid") pays("icon-bet", "waiting-bet", 0);
    else if (bet === "wiped") {
      sayNo(play, copy("board"), 0);
      dropCard(play, copy("waiting-bet"), WIPE.leaves);
      if (score) {
        strike(play, copy("icon-bet"), score, layer);
        count(
          score.firstChild!,
          before.players[index]!.score,
          view.players[index]!.score,
          WIPE.countAt,
          WIPE.count,
        );
      }
      for (const el of [layer, realStage(layer)])
        play(el, shake(7), WIPE.hits, SHAKE);
    } else if (bet) drops("icon-bet", "waiting-bet", 0, betLift);
    if (double)
      (double.scored ? pays : drops)(
        "icon-waiting",
        "waiting-double",
        bet === "paid" ? PAYS_NEXT : bet === "wiped" ? WIPED : 0,
      );
    if (double)
      pointsOut(play, pointsOn(copy("board")), bet === "wiped" ? WIPED : 0);
    // Only when it really stays, or after a wipe, for a while.
    if (bet === "wiped" || (bet === "lost" && !double))
      closeGap(play, layer, bet === "wiped" ? WIPE.leaves : 0);
    // Only a bump: the round end counts the points.
    if (bumps.length > 0)
      track(
        play,
        score,
        { scale: 1 },
        bumps.flatMap((at): Step[] => [
          [at, 0, { scale: 1.35 }],
          [at, BUMP, { scale: 1 }, out],
        ]),
      );
    after(length, onDone);
    return stop;
  }, [scene, parts, onDone]);

  return (
    <div ref={root} className="absolute inset-0">
      {scene && parts && (
        <>
          {parts.boardBox && (
            <OldWord
              view={scene.before}
              box={parts.boardBox}
              points={scene.points}
            />
          )}
          <Before view={scene.before} parts={parts} />
        </>
      )}
    </div>
  );
}

/** Shaken with the copies over it. */
const realStage = (layer: HTMLElement) =>
  partsRoot(layer)?.querySelector('[data-part="stage"]');

/** The chip pulls back from the number, hits the round's points off the panel, and falls. */
function strike(
  play: Play,
  chip: Element | null,
  score: HTMLElement,
  layer: HTMLElement,
) {
  if (!(chip instanceof HTMLElement)) return;
  const [from, to] = [chip, score].map((el) => centre(toLayer(el, layer)));
  const [x, y] = [to!.x - from!.x, to!.y - from!.y];
  const { leaves, pull, strikes, strikesAcross, hits, chipFalls, chipFall } =
    WIPE;
  // Across and down take their own times, so each is a property of its own.
  chip.style.position = "relative";
  const px = (name: "left" | "top", value: number) => ({
    [name]: `${value}px`,
  });
  track(play, chip, px("left", 0), [
    [leaves, pull, px("left", 34), out],
    [strikesAcross, hits - strikesAcross, px("left", x), inn],
    [chipFalls, chipFall, px("left", x - 70), inn],
  ]);
  track(play, chip, px("top", 0), [
    [leaves, pull, px("top", 30), out],
    [strikes, hits - strikes, px("top", y + 92), inn],
    [hits, chipFalls - hits, px("top", y + 118), out],
    [chipFalls, chipFall, px("top", 1140 - from!.y), inn],
  ]);
  track(play, chip, { scale: 1, rotate: "0deg" }, [
    [leaves, pull, { scale: 1.6, rotate: "14deg" }, out],
    [strikes, hits - strikes, { scale: 2.5, rotate: "-30deg" }, inn],
    [hits, chipFalls - hits, { scale: 2.5, rotate: "-20deg" }, out],
    [chipFalls, chipFall, { scale: 2.5, rotate: "-150deg" }, inn],
  ]);
  play(chip, [{ opacity: 1 }, { opacity: 0 }], chipFalls + chipFall, 0);

  const red = "var(--color-wrong-245)";
  const points = score.nextElementSibling;
  // Over the next player's panel, which they cross, and over the plate (z-1)
  // and the content above it (z-2) while it slides.
  score.closest<HTMLElement>('[data-part="players"] > *')!.style.zIndex = "3";
  // Red until the scene ends; not before the hit.
  for (const el of [points, score])
    if (el)
      track(play, el, { color: getComputedStyle(el).color }, [
        [hits, 0, { color: red }],
      ]);
  play(
    points,
    [
      { translate: "0 0", rotate: "0deg", easing: out },
      { translate: "30px -26px", rotate: "19deg", easing: inn, offset: 0.27 },
      { translate: "110px 200px", rotate: "70deg" },
    ],
    hits,
    WIPE.pointsFall,
  );
  play(
    points,
    [{ opacity: 1 }, { opacity: 0 }],
    hits + WIPE.pointsFall - 0.15,
    0.15,
  );
  track(play, score, { scale: 1 }, [
    [hits, 0, { scale: 1.35 }],
    [WIPE.scoreRests, BUMP, { scale: 1 }, out],
  ]);
}

/** The Double's icon takes the place of a bet's that leaves before it. */
function closeGap(play: Play, layer: HTMLElement, at: number) {
  const icon = layer.querySelector('[data-part="icon-waiting"]');
  const gone = icon?.previousElementSibling;
  if (!gone) return;
  const dx = toLayer(gone, layer).x - toLayer(icon, layer).x;
  play(
    icon,
    [{ translate: "0 0" }, { translate: `${dx}px 0` }],
    at,
    CLOSE_GAP,
    io,
  );
}

/** A played Dobro or Tudo ou nada, from its play to its end. */
export default function PlayedCardAnimation(props: AnimationProps) {
  const { kind } = props.event;
  return kind === "allOrNothingEnded" || kind === "doubleEnded" ? (
    <Ended {...props} />
  ) : (
    <Played {...props} />
  );
}

/** The played card in the stage's hand. */
const pileOf = (main: HTMLElement, { place }: ValueIcon) =>
  main.querySelector(
    `[data-part="${place === "waiting" ? "waiting-double" : "waiting-bet"}"]`,
  );
