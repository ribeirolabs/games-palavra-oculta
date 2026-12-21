import { useLayoutEffect, useRef, useState } from "react";

import { DoubleBadge } from "../components/DoubleBadge/DoubleBadge";
import { footer } from "../components/StageFooter/variants";
import {
  placesOf,
  waitingOf,
  type Waiting,
} from "../components/StageFooter/wells";
import {
  BET_TIMES,
  valueIconsOf,
  type ValueIcon,
} from "../components/ValueIcons/icons";
import { letterWorth } from "../engine/letterWorth";
import type { PublicView } from "../engine/types";
import { HAND_SLIDE } from "./anim-card-play.timing";
import { OldWord } from "./anim-played-card";
import {
  APPEAR,
  BADGE_OUT,
  COVER,
  FLIGHT_BACK,
  GILD,
  LAG,
  SETTLE,
  SETTLE_AT,
  UNDONE,
} from "./anim-played-card.timing";
import { FlyingIcon } from "./FlyingIcon";
import {
  artOf,
  centre,
  ease,
  handWell,
  LIFTED,
  moveHand,
  partsRoot,
  pointsArrived,
  pointsChange,
  pointsOn,
  pointsOut,
  reducedMotion,
  stageParts,
  timeline,
  toLayer,
  type Box,
} from "./motion";
import { covered, undonePlay, useUndone, type UndonePlay } from "./undone-play";

const { io, inn } = ease;

interface Scene extends UndonePlay {
  before: PublicView;
  after: PublicView;
  icon: ValueIcon;
  /** Its place in the row it left. */
  iconAt: number;
  /** The hand it is back in. */
  held: number;
  waiting: Waiting;
  /** What leaves the closed tiles with the last Double. */
  points: number | undefined;
}

function sceneOf(before: PublicView, after: PublicView): Scene | null {
  const undone = undonePlay(before, after);
  if (!undone || covered(after) || reducedMotion()) return null;
  const icon: ValueIcon =
    undone.card === "double"
      ? { place: "waiting", times: 2 }
      : { place: "bet", closed: false };
  const player = after.players.find((p) => p.id === after.turn?.player);
  return {
    ...undone,
    before,
    after,
    icon,
    iconAt: valueIconsOf(before).findIndex((i) => i.place === icon.place),
    held: player?.hand.length ?? 0,
    waiting: waitingOf(player),
    points:
      undone.card === "double" && !undone.second && pointsArrived()
        ? letterWorth(before)
        : undefined,
  };
}

/**
 * An undone Dobro or Tudo ou nada: its icon flies from beside "Palavra vale"
 * back into the card, which settles into its well. `WordValue` counts down.
 */
export function UndoPlay({ view }: { view: PublicView }) {
  const { scene, key, onDone } = useUndone(view, sceneOf);
  return scene && <UndoScene key={key} scene={scene} onDone={onDone} />;
}

/** From ValueIcons and RoundInfo: the icons' size, their gap, and the number's to the first. */
const ICON = 44;
const ICON_GAP = 10;
const NUMBER_GAP = 14;

function UndoScene({ scene, onDone }: { scene: Scene; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [boxes, setBoxes] = useState<{
    from: Box;
    card: Box;
    board?: Box;
  } | null>(null);
  const { card, second, held, waiting } = scene;

  // Measure the real screen first, then draw the copies over it.
  useLayoutEffect(() => {
    const layer = root.current;
    const main = partsRoot(layer);
    const { index, waiting } = scene;
    const back = main && handWell(main, index, waiting)?.firstElementChild;
    const worth = main?.querySelector<HTMLElement>('[data-part="worth"]');
    if (!layer || !back || !worth) return onDone();
    // Where the icon was: beside the number on screen, which may be large.
    const { x, y, w, h } = toLayer(worth, layer);
    const grow = Number(worth.style.getPropertyValue("--grow")) || 1;
    setBoxes({
      from: {
        x: x + w * grow + NUMBER_GAP + scene.iconAt * (ICON + ICON_GAP),
        y: y + (h - ICON) / 2,
        w: ICON,
        h: ICON,
      },
      card: toLayer(back, layer),
      board: stageParts(main, layer).boardBox,
    });
  }, [scene, onDone]);

  useLayoutEffect(() => {
    const layer = root.current;
    const main = partsRoot(layer);
    const { index, second, held, waiting } = scene;
    const back = main && handWell(main, index, waiting)?.firstElementChild;
    if (!layer || !main || !boxes || !(back instanceof HTMLElement)) return;
    const { play, after: later, stop } = timeline();
    const part = (name: string) => layer.querySelector(`[data-part="${name}"]`);

    play(
      part("undone-badge")?.firstElementChild,
      [
        { opacity: 1, scale: 1 },
        { opacity: 0, scale: 0.4 },
      ],
      0,
      BADGE_OUT,
      inn,
    );
    // The card has its own zoom, and its translate is zoomed with it.
    const lift = (LIFTED * back.offsetWidth) / boxes.card.w;
    play(
      back,
      [{ translate: `0 ${-lift}px` }, { translate: "0 0" }],
      SETTLE_AT,
      SETTLE,
      io,
    );
    if (second) {
      moveHand(
        play,
        main,
        layer,
        { index, change: "in", held, waiting },
        0,
        HAND_SLIDE,
      );
      play(back, [{ opacity: 0 }, { opacity: 1 }], SETTLE_AT, APPEAR);
    }

    const { board } = stageParts(main, layer);
    const oldWord = part("board");
    if (oldWord) {
      // Under its copy until the scene ends
      play(board, [{ opacity: 0 }, { opacity: 0 }], 0, 0);
      pointsOut(play, pointsOn(oldWord), 0);
    } else if (second) pointsChange(play, pointsOn(board), 0);

    const across = part("flying-icon");
    const down = across?.firstElementChild;
    const art = down?.firstElementChild;
    const to = artOf(boxes.card);
    const [a, b] = [centre(boxes.from), centre(to)];
    // The way it came: around the number.
    const [acrossAt, downAt] = b.x < a.x ? [LAG, 0] : [0, LAG];
    play(
      across,
      [{ translate: "0 0" }, { translate: `${b.x - a.x}px 0` }],
      acrossAt,
      FLIGHT_BACK,
      io,
    );
    play(
      down,
      [{ translate: "0 0" }, { translate: `0 ${b.y - a.y}px` }],
      downAt,
      FLIGHT_BACK,
      io,
    );
    play(art, [{ scale: 1 }, { scale: to.w / ICON }], 0, UNDONE, io);
    play(
      art,
      [{}, { color: "var(--color-advantage-icon)" }],
      UNDONE - GILD,
      GILD,
    );
    play(
      art?.querySelector('[data-part="icon-ground"]'),
      [{ opacity: 1 }, { opacity: 0 }],
      UNDONE - COVER,
      COVER,
    );
    later(UNDONE, onDone);
    return stop;
  }, [scene, boxes, onDone]);

  return (
    <div
      ref={root}
      data-part="undo-play"
      data-playing
      className="absolute inset-0"
    >
      {boxes && (
        <>
          {scene.points !== undefined && boxes.board && (
            <OldWord
              view={scene.before}
              box={boxes.board}
              points={scene.points}
            />
          )}
          {!second && (
            <div
              data-part="undone-badge"
              className="absolute"
              style={{
                left: boxes.card.x,
                top: boxes.card.y - LIFTED,
                width: boxes.card.w,
              }}
            >
              <DoubleBadge
                card={card}
                times={card === "double" ? 2 : BET_TIMES}
                size="stage"
                className={footer({ places: placesOf(held, waiting) }).badge()}
              />
            </div>
          )}
          <FlyingIcon icon={scene.icon} box={boxes.from} />
        </>
      )}
    </div>
  );
}
