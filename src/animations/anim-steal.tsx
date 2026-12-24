import { useLayoutEffect, useRef, useState } from "react";

import { Card } from "../components/Card/Card";
import { waitingOf } from "../components/StageFooter/wells";
import { t } from "../i18n";
import type { AnimationProps } from ".";
import { PickCopy } from "./anim-cancel-play";
import {
  BOARD_OUT,
  CAPTION_IN,
  CAPTION_OUT,
  DIP_BACK,
  DIP_BY,
  DIP_DOWN,
  FACE,
  FACE_AT,
  FLY,
  FLY_AT,
  GAP,
  HOME,
  HOME_AT,
  HOME_LANDS_AT,
  LANDS_AT,
  LENGTH,
  LIFT,
  LIFT_BY,
  LIFT_GROWS,
  POP_BACK,
  POP_BY,
  POP_UP,
  REDUCED_LENGTH,
  SETTLE_BACK,
  SETTLE_BY,
  SETTLE_UP,
  TEXTS_OUT,
  VEIL_IN,
  VEIL_OUT,
} from "./anim-steal.timing";
import { boardParts, openBoard, partsNow, wordIn } from "./attack-board";
import {
  ease,
  GLIDE,
  handWell,
  moveHand,
  partsRoot,
  placesChange,
  reducedMotion,
  sizeName,
  timeline,
  toLayer,
  track,
  type Box,
} from "./motion";
import { panelOf } from "./self-play";
import {
  inFooter,
  isStolen,
  sitsOut,
  smallHand,
  stolenPlace,
} from "./stolen-card";
import { handOf } from "./undone-play";

const { out, io } = ease;

/** Puts the big card, at rest in `rest`, over `box`. The faces' shapes differ, so width and height scale apart. */
const over = (rest: Box, box: Box): Keyframe => ({
  translate: `${box.x + box.w / 2 - rest.x - rest.w / 2}px ${box.y + box.h / 2 - rest.y - rest.h / 2}px`,
  scale: `${box.w / rest.w} ${box.h / rest.h}`,
});
const moved = (box: Box, y: number): Box => ({ ...box, y: box.y + y });
const grown = ({ x, y, w, h }: Box, by: number): Box => {
  const tall = (h * by) / w;
  return { x: x - by / 2, y: y - tall / 2, w: w + by, h: h + tall };
};

/**
 * A stolen card leaves the victim's hand, or its place on the pick's board,
 * shows big at the centre and goes to the thief's hand, face up all the way.
 * Scene "Roubo de carta" of the design's animations.
 */
export default function StealAnimation({
  event,
  view,
  before,
  onDone,
}: AnimationProps) {
  const root = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const caption = useRef<HTMLDivElement>(null);
  const flying = useRef<HTMLDivElement>(null);
  const start = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  // Frozen at mount: only the last action's own views count.
  const [scene] = useState(() =>
    isStolen(event) && before ? { event, view, before } : null,
  );
  const picked = scene?.before.phase.kind === "choosingSteal";

  useLayoutEffect(() => {
    const layer = root.current;
    const main = partsRoot(layer);
    const card = flying.current;
    if (!scene || !layer || !main || !card) {
      onDone();
      return;
    }
    const { play, after, stop } = timeline();
    if (reducedMotion()) {
      after(REDUCED_LENGTH, onDone);
      return stop;
    }
    const { event, view, before } = scene;

    // Measured before the first move
    const big = toLayer(card, layer);
    const left = stolenPlace(main, layer, event, view, before);
    const index = handOf(before, event.from).findIndex(
      (c) => !c.faceDown && !event.card.faceDown && c.card === event.card.card,
    );
    const pick = copy.current?.querySelector<HTMLElement>(
      '[data-part="picker-card"]',
    );
    const board = pick && boardParts(pick);
    const values = board && partsNow(board);
    const stageWord = wordIn(main);
    // Each of the target's cards is in a slot with its label.
    const slot = board?.rows[0]?.children[index];
    const chosen = slot?.firstElementChild;
    const from = chosen ? toLayer(chosen, layer) : left?.box;

    const hand = handOf(view, event.player);
    const waiting = waitingOf(view.players.find((p) => p.id === event.player));
    const place = inFooter(view, event.player)
      ? handWell(main, hand.length - 1, waiting)?.firstElementChild
      : smallHand(main, event.player)?.children[hand.length - 1];
    if (!from || !place) {
      onDone();
      return stop;
    }
    const to = toLayer(place, layer);

    // The small faces, stretched over the big one
    for (const { current } of [start, end]) {
      const face = current?.firstElementChild;
      if (!(face instanceof HTMLElement)) continue;
      const { offsetWidth: w, offsetHeight: h } = face;
      Object.assign(face.style, {
        transformOrigin: "0 0",
        scale: `${big.w / w} ${big.h / h}`,
      });
    }

    // The place already has the card: empty until it lands
    play(place, [{ opacity: 0 }, { opacity: 0 }], 0, LENGTH);

    // The victim
    if (!chosen)
      track(play, panelOf(main, view, event.from), { translate: "0px 0px" }, [
        [0, DIP_DOWN, { translate: `0px ${DIP_BY}px` }, out],
        [DIP_DOWN, DIP_BACK, { translate: "0px 0px" }, io],
      ]);
    left?.close(play, FLY_AT, GAP);

    // The thief's hand opens a place for it, as for a won card.
    const change = {
      index: hand.length - 1,
      change: "in",
      held: hand.length,
      waiting,
    } as const;
    if (inFooter(view, event.player)) {
      if (placesChange(change)) moveHand(play, main, layer, change, 0, GLIDE);
      sizeName(play, card, change, HOME_AT, HOME, io);
    } else if (!chosen && inFooter(view, event.from)) {
      const owner = view.players.find((p) => p.id === event.from);
      const held = handOf(view, event.from).length;
      const left = {
        index,
        change: "out",
        held,
        waiting: waitingOf(owner),
      } as const;
      sizeName(play, card, left, FLY_AT, FLY, io);
    }

    // The board opens onto the stage under the card.
    if (board && stageWord) {
      const hide = (el: Element | null) =>
        play(el, [{ opacity: 0 }, { opacity: 0 }], 0, LENGTH);
      openBoard(play, hide, stageWord, layer, board, values!);
      for (const [text, x] of [
        [board.headline, "-90px"],
        [board.who, "90px"],
      ] as const)
        play(
          text,
          [{ translate: "0px 0px" }, { translate: `${x} 0px` }],
          0,
          TEXTS_OUT,
          ease.inn,
        );
      play(board.card, [{ opacity: 1 }, { opacity: 0 }], 0, BOARD_OUT);
      if (chosen) hide(chosen);
    }

    // The card
    track(play, card, over(big, from), [
      [
        0,
        LIFT,
        over(
          big,
          moved(chosen ? grown(from, from.w * LIFT_GROWS) : from, -LIFT_BY),
        ),
        out,
      ],
      [FLY_AT, FLY, over(big, big), io],
      [LANDS_AT, POP_UP, over(big, grown(big, POP_BY)), out],
      [LANDS_AT + POP_UP, POP_BACK, over(big, big), io],
      [HOME_AT, HOME, over(big, to), io],
      [HOME_LANDS_AT, SETTLE_UP, over(big, moved(to, -SETTLE_BY)), out],
      [HOME_LANDS_AT + SETTLE_UP, SETTLE_BACK, over(big, to), io],
    ]);
    play(start.current, [{ opacity: 1 }, { opacity: 0 }], FACE_AT, FACE);
    play(
      end.current,
      [{ opacity: 0 }, { opacity: 1 }],
      HOME_LANDS_AT - FACE,
      FACE,
    );

    track(play, veil.current, { opacity: 0 }, [
      [board ? 0 : FLY_AT, VEIL_IN, { opacity: 1 }, io],
      [HOME_AT, VEIL_OUT, { opacity: 0 }, io],
    ]);
    track(play, caption.current, { translate: "0px 24px", opacity: 0 }, [
      [LANDS_AT, CAPTION_IN, { translate: "0px 0px", opacity: 1 }, out],
      [HOME_AT, CAPTION_OUT, { translate: "0px 16px", opacity: 0 }, ease.inn],
    ]);
    after(LENGTH, onDone);
    return stop;
  }, [scene, onDone]);

  if (!scene) return null;
  const { event: stolen } = scene;
  const nameOf = (id: string) =>
    scene.view.players.find((p) => p.id === id)?.name ?? id;
  const name =
    "min-w-0 truncate font-title text-[80px]/24 font-medium text-cream-65";

  return (
    <div ref={root} data-part="steal" className="absolute inset-0">
      {picked && !reducedMotion() && (
        <div ref={copy} inert>
          <PickCopy view={scene.before} />
        </div>
      )}
      <div
        ref={veil}
        className="absolute -inset-x-(--bleed) inset-y-0 bg-iron-975/82"
      />
      <div
        ref={caption}
        className="absolute inset-x-[100px] top-[calc(50%+266px)] flex items-baseline justify-center gap-[22px] font-ui text-[56px]/24 text-cream-300"
      >
        <span className={name}>{nameOf(stolen.player)}</span>
        <span className="shrink-0">{t("anim-steal.stole")}</span>
        <span className={name}>{nameOf(stolen.from)}</span>
      </div>
      <div
        ref={flying}
        data-part="stolen-card"
        className="absolute top-[calc(50%-340px)] left-[746px]"
      >
        <Card card={stolen.card} className="[zoom:2.3]" />
        {/* A panel's small card, over the big one at that end */}
        {!picked && !inFooter(scene.before, stolen.from) && (
          <div ref={start} className="absolute inset-0 opacity-0">
            <Card
              card={stolen.card}
              size="mini"
              disabled={sitsOut(scene.before, stolen.from)}
            />
          </div>
        )}
        {!inFooter(scene.view, stolen.player) && (
          <div ref={end} className="absolute inset-0 opacity-0">
            <Card
              card={stolen.card}
              size="mini"
              disabled={sitsOut(scene.view, stolen.player)}
            />
          </div>
        )}
      </div>
    </div>
  );
}
