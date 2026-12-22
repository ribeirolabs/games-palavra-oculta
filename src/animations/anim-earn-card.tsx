import { useLayoutEffect, useRef, useState } from "react";

import { Card } from "../components/Card/Card";
import { IncomingCard } from "../components/IncomingCard/IncomingCard";
import { waitingOf } from "../components/StageFooter/wells";
import { StreakTray } from "../components/StreakTray/StreakTray";
import { tile } from "../components/WordBoard/variants";
import { config } from "../engine/config";
import type { CardId, PublicView, Rarity } from "../engine/types";
import { activePlayer, isHeldCard } from "../engine/view";
import { HANDOVER } from "../hooks/useRevealing";
import { t } from "../i18n";
import type { AnimationProps } from ".";
import {
  CHOOSE_AT,
  CHOOSE_HOLD,
  DIAMONDS_LIGHT_AT,
  FLIP_AT,
  HAND_LENGTH,
  HELD_LENGTH,
  REDUCED_LENGTH,
  TRAY_CHOOSE_AT,
  TRAY_FLIP_AT,
  TRAY_HAND_LENGTH,
} from "./anim-earn-card.timing";
import {
  ease,
  GLIDE,
  handWell,
  home,
  moveHand,
  partsRoot,
  place,
  placesChange,
  reducedMotion,
  sizeName,
  timeline,
  toLayer,
  track,
  type Step,
} from "./motion";

const { out, io, back } = ease;

// Copied from WordBoard.tsx, which doesn't export it.
const starPoints =
  "50.0,44.0 59.4,67.1 84.2,68.9 65.2,84.9 71.2,109.1 50.0,96.0 28.8,109.1 34.8,84.9 15.8,68.9 40.6,67.1";

/** The big card at the center: 2.3×, centered on (960, cy). */
const S0 = 2.3;
const CX = 960;
const CY = 240 + 126 * S0;

type Frame = [at: number, frame: Keyframe, easing?: string];

/** A frame list as `track`'s `from` and steps: each frame's easing leaves it. */
const steps = (frames: Frame[]): [Keyframe, Step[]] => [
  frames[0]![1],
  frames
    .slice(1)
    .map(([at, frame], i) => [
      frames[i]![0],
      at - frames[i]![0],
      frame,
      frames[i]![2] ?? "linear",
    ]),
];

const rarityOf = (id: CardId) =>
  (Object.keys(config.rarity) as Rarity[]).find((level) =>
    (config.rarity[level] as readonly CardId[]).includes(id),
  ) ?? "common";

/** The part outside this animation whose `aria-label` is `label`. */
function byLabel(parts: Element, mine: Element, role: string, label: string) {
  return [...parts.querySelectorAll(`[role="${role}"]`)].find(
    (el) => !mine.contains(el) && el.getAttribute("aria-label") === label,
  );
}

/** What the scene draws, frozen at mount. `null` for the skipped sources. */
function sceneOf(event: AnimationProps["event"], view: PublicView) {
  if (event.kind !== "cardEarned") return null;
  if (event.source === "shop" || event.source === "start") return null;
  // anim-last-place shows these together.
  if (event.source === "lastPlace" && view.lastPlaceCards) return null;
  const player = view.players.find((p) => p.id === event.player);
  if (!player) return null;
  // Cards earned later in the same action were appended after this one.
  const later = view.events.filter(
    (e) =>
      e.kind === "cardEarned" &&
      e.id > event.id &&
      e.player === event.player &&
      !e.fullHand,
  ).length;
  const length = view.settings.streakLength;
  // Shown until Continuar: the moment takes over, then anim-discard flies it.
  const held = event.fullHand && isHeldCard(event, view.players);
  return {
    held,
    card: event.card,
    source: event.source,
    fullHand: event.fullHand && !held,
    // The choice comes up under the last scene; any other leads to a scene.
    last: view.events.at(-1)?.id === event.id,
    player,
    length,
    trayLabel: t("ui-streak-tray.label", {
      count: Math.min(player.streak ?? 0, length),
      length,
    }),
    // Their hand is in the footer, after the round's last letter too, until
    // the results cover it.
    inTurn:
      activePlayer(view) === event.player &&
      (view.phase.kind === "turn" ||
        view.events.some((e) => e.kind === "roundEnded" && e.id > event.id)),
    // The card's place in the hand.
    index: player.hand.length - 1 - later,
    tiles: view.tiles,
    prizePosition: view.prizePosition,
  };
}

/**
 * An earned card comes out of the streak tray, grows out of the prize star or
 * pops in at the center, turns over and drops into the hand. With a full hand
 * the hand rises instead, for "Qual carta sai?". Scenes "Ganha uma carta",
 * "Ganha com a mão cheia" and "Letra com estrela" of the design's animations.
 */
export default function EarnCardAnimation({
  event,
  view,
  onDone,
}: AnimationProps) {
  const root = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const choose = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const tray = useRef<HTMLDivElement>(null);
  const star = useRef<HTMLDivElement>(null);
  const [scene] = useState(() => sceneOf(event, view));

  useLayoutEffect(() => {
    const el = root.current;
    const tl = timeline();
    if (!scene || !el) {
      onDone();
      return;
    }
    if (reducedMotion()) {
      // The choose step, or the held card, is already under the layer.
      if (scene.fullHand || scene.held) onDone();
      else tl.after(REDUCED_LENGTH, onDone);
      return tl.stop;
    }
    const parts = partsRoot(el) ?? el;
    const reveal = frame.current;
    const flying = card.current!;
    const box = home(flying, el);
    const P = (x: number, y: number, s: number) => place(box, x, y, s);
    const big = P(CX - 93 * S0, 240, S0);

    // Where the card comes from
    let start: Frame[];
    // The flying card's opacity, as one track
    let shown: Frame[];
    let flipAt = FLIP_AT;
    let streak = false;
    const realTray =
      scene.source === "streak"
        ? byLabel(parts, el, "img", scene.trayLabel)
        : undefined;
    if (realTray && tray.current) {
      // Times of `ganha()` minus 0.45 s: its first beat played in anim-letter.
      streak = true;
      flipAt = TRAY_FLIP_AT;
      const at = toLayer(realTray, el);
      const copy = tray.current.firstElementChild as HTMLElement;
      tray.current.style.left = `${at.x}px`;
      tray.current.style.top = `${at.y}px`;
      copy.style.zoom = String(at.w / copy.offsetWidth);
      track(
        tl.play,
        tray.current,
        ...steps([
          [0, { opacity: 1 }],
          [1.55, { opacity: 1 }],
          [1.55, { opacity: 0 }],
        ]),
      );
      copy.querySelectorAll('[data-part="diamond"]').forEach((diamond, i) => {
        const at = DIAMONDS_LIGHT_AT + 0.1 * i;
        track(
          tl.play,
          diamond,
          ...steps([
            [at, { scale: 1 }, out],
            [at + 0.12, { scale: 1.35 }, io],
            [at + 0.28, { scale: 1 }],
          ]),
        );
      });
      // Without its card slot, the card leaves from the tray's center
      const slot = copy.querySelector('[data-part="card-slot"]');
      const s = toLayer(slot ?? copy, el);
      track(
        tl.play,
        slot,
        ...steps([
          [0.8, { opacity: 1 }],
          [0.8, { opacity: 0 }],
        ]),
      );
      start = [
        [0.8, P(s.x + s.w / 2 - 93 * 0.2, s.y + s.h / 2 - 126 * 0.2, 0.2), io],
        [1.4, P(746, 240, S0)],
      ];
      shown = [
        [0.8, { opacity: 0 }],
        [0.8, { opacity: 1 }],
      ];
    } else {
      // Times of "Letra com estrela" minus 2.85 s
      start = [
        [0.45, P(CX - 93 * 1.5, CY - 126 * 1.5, 1.5), back],
        [0.77, big],
      ];
      shown = [
        [0.45, { opacity: 0 }],
        [0.55, { opacity: 1 }],
      ];
      const board = byLabel(parts, el, "group", t("ui-word.board"));
      const k =
        scene.source === "prize" && scene.prizePosition !== null
          ? scene.tiles
              .slice(0, scene.prizePosition)
              .filter((c) => c !== " " && c !== "-").length
          : -1;
      const prizeTile = board?.querySelectorAll('[role="img"], button')[k];
      if (prizeTile) {
        // The star where anim-letter left it, over the prize tile
        const at = toLayer(prizeTile, el);
        track(
          tl.play,
          star.current,
          ...steps([
            [
              0,
              {
                translate: `${at.x + 84 - 75}px ${at.y - 33 - 75}px`,
                scale: "1.12",
                rotate: "72deg",
              },
              io,
            ],
            [
              0.55,
              {
                translate: `${CX - 75}px ${CY - 75}px`,
                scale: String((1.12 * S0) / 1.5),
                rotate: "360deg",
              },
            ],
          ]),
        );
        track(
          tl.play,
          star.current,
          ...steps([
            [0, { opacity: 1 }],
            [0.77, { opacity: 1 }],
            [0.77, { opacity: 0 }],
          ]),
        );
      }
    }

    // It turns over; a face-down defense never does
    if (!scene.card.faceDown)
      track(
        tl.play,
        flying.firstElementChild,
        ...steps([
          [flipAt, { transform: "perspective(1600px) rotateY(180deg)" }, io],
          [flipAt + 0.55, { transform: "perspective(1600px) rotateY(360deg)" }],
        ]),
      );

    // Facing us, it turns slowly until it leaves. A full hand's waits for the choice.
    if (!scene.fullHand)
      track(
        tl.play,
        flying,
        ...steps([
          [flipAt + 0.55, { "--idle-card": 0 }, io],
          [flipAt + 1.35, { "--idle-card": 1 }],
          [3.15, { "--idle-card": 1 }, io],
          [3.7, { "--idle-card": 0 }],
        ]),
      );

    // The reveal frame: veil, then caption; its own card is the flying one
    const veilAt = streak ? 0.8 : 0;
    const captionAt = streak ? 2.05 : 1.85;
    const own = reveal?.querySelector<HTMLElement>('[data-part="new-card"]');
    if (own) own.style.visibility = "hidden";
    const veil = reveal?.querySelector('[data-part="veil"]');
    const caption = reveal?.querySelector('[data-part="caption"]');

    if (scene.fullHand) {
      const T = streak ? TRAY_CHOOSE_AT : CHOOSE_AT;
      track(tl.play, flying, ...steps([[0, big], ...start, [T, big]]));
      track(
        tl.play,
        veil,
        ...steps([
          [veilAt, { opacity: 0 }],
          [veilAt + 0.4, { opacity: 1 }],
        ]),
      );
      track(
        tl.play,
        caption,
        ...steps([
          [captionAt, { opacity: 0 }],
          [captionAt + 0.3, { opacity: 1 }],
        ]),
      );
      // The choose frame takes over, with its own card where the flying one is
      track(
        tl.play,
        flying,
        ...steps([...shown, [T, { opacity: 1 }], [T, { opacity: 0 }]]),
      );
      for (const [part, from, to] of [
        [frame.current, 1, 0],
        [choose.current, 0, 1],
      ] as const)
        track(
          tl.play,
          part,
          ...steps([
            [T, { opacity: from }],
            [T, { opacity: to }],
          ]),
        );
      const section = choose.current;
      const end = T + CHOOSE_HOLD;
      // Without its tray, a streak card ends sooner than the choice counts on.
      const under =
        scene.source === "streak" && !streak
          ? HANDOVER - (TRAY_CHOOSE_AT - CHOOSE_AT)
          : HANDOVER;
      // The veil darkens from the reveal's 0.82 to the choose step's 0.93, then
      // fades over the choice's own, so the stage behind doesn't blink.
      track(
        tl.play,
        section?.querySelector('[data-part="veil"]'),
        ...steps([
          [T, { opacity: 0.82 / 0.93 }],
          [T + 0.3, { opacity: 1 }],
          ...(scene.last
            ? ([
                [end - under, { opacity: 1 }],
                [end, { opacity: 0 }],
              ] satisfies Frame[])
            : []),
        ]),
      );
      const hand = section?.querySelectorAll('[data-part="hand-card"]') ?? [];
      hand.forEach((held, i) => {
        const t0 = T + 0.08 * i;
        track(
          tl.play,
          held,
          ...steps([
            [T, { opacity: 0 }],
            [T + 0.2, { opacity: 1 }],
          ]),
        );
        track(
          tl.play,
          held,
          ...steps([
            [t0 + 0.1, { translate: "0 12px" }, out],
            [t0 + 0.26, { translate: "0 -8px" }, io],
            [t0 + 0.46, { translate: "0 0" }],
          ]),
        );
        track(
          tl.play,
          held.querySelector('[data-part="mark"]'),
          ...steps([
            [t0 + 0.35, { scale: "0.2", opacity: 0 }, back],
            [t0 + 0.61, { scale: "1", opacity: 1 }],
          ]),
        );
      });
      track(
        tl.play,
        section?.querySelector('[data-part="new-card"] [data-part="mark"]'),
        ...steps([
          [T + 0.6, { scale: String(0.2 / 1.2), opacity: 0 }, back],
          [T + 0.86, { scale: "1", opacity: 1 }],
        ]),
      );
      track(
        tl.play,
        section?.querySelector('[data-part="caption"]'),
        ...steps([
          [T + 0.25, { translate: "0 24px", opacity: 0 }, out],
          [T + 0.65, { translate: "0 0", opacity: 1 }],
        ]),
      );
      tl.after(end, onDone);
      return tl.stop;
    }

    if (scene.held) {
      track(tl.play, flying, ...steps([[0, big], ...start]));
      track(tl.play, flying, ...steps(shown));
      track(
        tl.play,
        veil,
        ...steps([
          [veilAt, { opacity: 0 }],
          [veilAt + 0.4, { opacity: 1 }],
          // Stays to the end: the moment's own veil is under it, and a fade
          // here would stack the two and make the stage blink dark.
        ]),
      );
      track(
        tl.play,
        caption,
        ...steps([
          [captionAt, { opacity: 0 }],
          [captionAt + 0.3, { opacity: 1 }],
        ]),
      );
      tl.after(HELD_LENGTH, onDone);
      return tl.stop;
    }

    // To the hand
    track(
      tl.play,
      veil,
      ...steps([
        [veilAt, { opacity: 0 }],
        [veilAt + 0.4, { opacity: 1 }],
        [3.15, { opacity: 1 }],
        [3.55, { opacity: 0 }],
      ]),
    );
    track(
      tl.play,
      caption,
      ...steps([
        [captionAt, { opacity: 0 }],
        [captionAt + 0.3, { opacity: 1 }],
        [3.15, { opacity: 1 }],
        [3.55, { opacity: 0 }],
      ]),
    );
    const path: Frame[] = [[0, big], ...start, [3.15, big, io]];
    let fade: Frame[] = [[3.7, { opacity: 1 }]];
    const { index, player } = scene;
    const waiting = waitingOf(player);
    const held =
      scene.inTurn && parts instanceof HTMLElement
        ? handWell(parts, index, waiting)?.firstElementChild
        : undefined;
    if (held && parts instanceof HTMLElement) {
      const { x, y, w } = toLayer(held, el);
      const s = w / 186;
      path.push(
        [3.7, P(x, y, s), out],
        [3.8, P(x, y - 4, s + 0.03), io],
        [3.92, P(x, y, s)],
      );
      // The place already has the card: empty until it lands
      track(
        tl.play,
        held,
        ...steps([
          [0, { opacity: 0 }],
          [3.7, { opacity: 0 }],
          [3.7, { opacity: 1 }],
        ]),
      );
      const hand = {
        index,
        change: "in",
        held: player.hand.length,
        waiting,
      } as const;
      sizeName(tl.play, flying, hand, 3.15, 0.55, io);
      // A letter opened the new place already, in anim-letter, or Continuar does, in anim-discard.
      if (placesChange(hand) && scene.source === "steal")
        moveHand(tl.play, parts, el, hand, 0, GLIDE);
    } else {
      const name = [...parts.querySelectorAll("*")].find(
        (e) =>
          !el.contains(e) &&
          e.childElementCount === 0 &&
          e.textContent === scene.player.name &&
          toLayer(e, el).y < 300,
      );
      if (name) {
        const at = toLayer(name, el);
        path.push([
          3.7,
          P(at.x + at.w / 2 - 93 * 0.3, at.y + at.h / 2 - 126 * 0.3, 0.3),
        ]);
        fade = [
          [3.6, { opacity: 1 }],
          [3.7, { opacity: 0 }],
        ];
      } else
        fade = [
          [3.15, { opacity: 1 }],
          [3.7, { opacity: 0 }],
        ];
    }
    track(tl.play, flying, ...steps(path));
    track(tl.play, flying, ...steps([...shown, ...fade]));
    tl.after(streak ? TRAY_HAND_LENGTH : HAND_LENGTH, onDone);
    return tl.stop;
  }, [scene, onDone]);

  if (!scene) return null;
  const { card: earned, player, length } = scene;
  const frameProps = {
    playerName: player.name,
    card: earned,
    source: scene.source,
    hand: player.hand,
  };

  return (
    <div ref={root} className="absolute inset-0">
      {scene.source === "streak" && (
        <div ref={tray} className="absolute flex opacity-0">
          <StreakTray streak={length} length={length} />
        </div>
      )}
      <div ref={frame} className="absolute -inset-x-(--bleed) inset-y-0">
        <IncomingCard {...frameProps} step="reveal" />
      </div>
      {scene.fullHand && (
        <div
          ref={choose}
          className="absolute -inset-x-(--bleed) inset-y-0 opacity-0"
        >
          <IncomingCard {...frameProps} step="choose" />
        </div>
      )}
      {scene.source === "prize" && (
        <div
          ref={star}
          className="absolute top-0 left-0 size-[150px] opacity-0"
        >
          <svg
            aria-hidden="true"
            viewBox="0 26.5 100 100"
            className="size-full"
          >
            <polygon
              points={starPoints}
              strokeWidth={5}
              strokeLinejoin="round"
              className={tile({ state: "hiddenPrize" }).oval()}
            />
          </svg>
        </div>
      )}
      {/* Moves and fades outside, turns inside: an opacity would flatten the 3D turn */}
      <div
        ref={card}
        className="absolute top-0 left-0 h-[252px] w-[186px] opacity-0"
      >
        <div className="size-full transform-3d">
          <Card
            card={earned}
            idle="shown"
            className="absolute inset-0 backface-hidden"
          />
          {!earned.faceDown && (
            <Card
              card={{ faceDown: true, back: rarityOf(earned.card) }}
              className="absolute inset-0 rotate-y-180 backface-hidden"
            />
          )}
        </div>
      </div>
    </div>
  );
}
