import { useLayoutEffect, useRef, useState } from "react";

import { waitingOf } from "../components/StageFooter/wells";
import type { ValueIcon } from "../components/ValueIcons/icons";
import { WordBoard } from "../components/WordBoard/WordBoard";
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
} from "./anim-played-card.timing";
import { Before } from "./Before";
import { FlyingIcon } from "./FlyingIcon";
import {
  artOf,
  centre,
  dropCard,
  dropIcon,
  ease,
  leftFrom,
  LIFTED,
  moveHand,
  panelScore,
  partsRoot,
  reducedMotion,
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

const { out, io, back } = ease;

/** A closed bet waits this far out of its well. */
const SETTLED = 8;

/**
 * A played Dobro or Tudo ou nada lifts out of its well, and its icon flies from
 * its art to its place beside "Palavra vale". `WordValue` counts the number up
 * from there. Another Dobro slides in behind the first, and its icon flies into
 * the first one's.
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
    return { before: liveBefore, icon, hand, second };
  });
  const [boxes, setBoxes] = useState<{
    info: Box;
    from: Box;
    to: Box;
  } | null>(null);

  // Measure the real screen first, then draw the copies over it.
  useLayoutEffect(() => {
    const layer = root.current;
    const main = partsRoot(layer);
    if (reducedMotion() || !scene || !layer || !main) return onDone();
    const { icon, hand, second } = scene;
    const { info } = stageParts(main, layer);
    const mark = main.querySelector(`[data-part="icon-${icon.place}"]`);
    const card = pileOf(main, icon)?.firstElementChild;
    // The first one stays in the well it was held in, lifted.
    const from = second
      ? leftFrom(main, layer, hand.index, hand.held, hand.waiting)
      : card && toLayer(card, layer);
    if (!info || !mark || !from) return onDone();
    // Beside the number at its own size, which an earlier count may still hold large.
    const worth = mark.closest<HTMLElement>('[data-part="worth"]')!.style;
    const grow = worth.getPropertyValue("--grow");
    worth.setProperty("--grow", "1");
    setBoxes({ info, from: artOf(from), to: toLayer(mark, layer) });
    worth.setProperty("--grow", grow);
  }, [scene, onDone]);

  useLayoutEffect(() => {
    const layer = root.current;
    const main = partsRoot(layer);
    if (!layer || !main || !scene || !boxes) return;
    const { play, after, stop } = timeline();
    const { icon, hand, second } = scene;
    const pile = pileOf(main, icon);

    if (second) {
      // The others close the gap, and grow from a hand of four or five.
      moveHand(play, main, layer, hand, 0, HAND_SLIDE);
      play(
        pile?.firstElementChild,
        [{ translate: "-16px 14px" }, { translate: "0 0" }],
        0,
        SECOND,
        out,
      );
    } else
      play(
        pile,
        [{ translate: `0 ${LIFTED}px` }, { translate: "0 0" }],
        0,
        LIFT,
        out,
      );
    // The second's "×4" is already there, in place of "×2": it pops at once.
    play(
      pile?.querySelector('[data-part="double-badge"]'),
      [
        { scale: second ? 0.6 : 0.4, opacity: second ? 1 : 0 },
        { scale: 1, opacity: 1 },
      ],
      second ? 0 : BADGE_AT,
      BADGE_POP,
      back,
    );

    const across = layer.querySelector('[data-part="flying-icon"]');
    const down = across?.firstElementChild;
    const art = down?.firstElementChild;
    // It rides up with the card, so its art is never drawn twice.
    if (!second)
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
    const real = second ? stageParts(main, layer).infoLine : mark;
    play(real, [{ opacity: 0 }, { opacity: 1 }], LANDS_AT, 0);
    for (const copy of [across, layer.querySelector('[data-part="before"]')])
      play(copy, [{ opacity: 1 }, { opacity: 0 }], LANDS_AT, 0);
    // On both, so the real one takes over in the middle of it.
    for (const el of [across, mark])
      track(play, el, { scale: 1 }, [
        [BUMP_AT, BUMP_UP, { scale: 1.22 }, out],
        [BUMP_AT + BUMP_UP, BUMP_DOWN, { scale: 1 }, io],
      ]);
    after(PLAYED, onDone);
    return stop;
  }, [scene, boxes, onDone]);

  return (
    <div ref={root} className="absolute inset-0">
      {scene && boxes && (
        <>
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
function Ended({ event: liveEvent, view, before, onDone }: AnimationProps) {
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
    return { before, index, length, double, bet };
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
    const { play, after, stop } = timeline();
    const { before, index, length, double, bet } = scene;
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
    else if (bet) drops("icon-bet", "waiting-bet", 0, betLift);
    if (double)
      (double.scored ? pays : drops)(
        "icon-waiting",
        "waiting-double",
        bet === "paid" ? PAYS_NEXT : 0,
      );
    else if (bet) closeGap(play, layer, 0);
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
            <div
              data-part="board"
              className="absolute"
              style={{ left: parts.boardBox.x, top: parts.boardBox.y }}
            >
              <WordBoard
                look="stage"
                tiles={scene.before.tiles}
                prizePosition={scene.before.prizePosition}
                maxWidth={parts.boardBox.w}
              />
            </div>
          )}
          <Before view={scene.before} parts={parts} />
        </>
      )}
    </div>
  );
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
