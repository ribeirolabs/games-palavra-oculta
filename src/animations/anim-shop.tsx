import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { Card } from "../components/Card/Card";
import { Shop, ShopBought } from "../components/Shop/Shop";
import { shop as shopStyles } from "../components/Shop/variants";
import type { PublicCard, PublicGameEvent, PublicTimer } from "../engine/types";
import { t } from "../i18n";
import type { AnimationProps } from ".";
import { closesShop, noticeFollows, SHOP_CLOSE } from "./anim-shop-skip.timing";
import { shopHold, shopSteps } from "./anim-shop.timing";
import {
  ease,
  reducedMotion,
  timeline,
  toLayer,
  track,
  type Box,
  type Step,
} from "./motion";

const { out, io, inn } = ease;
const lin = "linear";

/** The hand's drop below the table, as in the design. */
const DOWN = 330;
/** A detail card's own width and height. */
const CARD_W = 360;
const CARD_H = 500;
/** A hand card's, and the zoom that makes one as wide as a detail card. */
const HAND_W = 186;
const HAND_H = 252;
const HAND_ZOOM = CARD_W / HAND_W;

const options = ["defense", "common", "uncommon", "rare"] as const;

/** The 15 s shop timer, frozen at 12 s: the old buyer's is gone from the view. */
const frozenTimer: PublicTimer = {
  id: "anim",
  kind: "shop",
  owner: null,
  durationMs: 15000,
  endsAt: 12000,
  remainingMs: 12000,
};

type Bought = Extract<PublicGameEvent, { kind: "shopBought" }>;

/** A shop purchase, scenes "Compra uma carta", "Mão cheia" and "Compra uma defesa" of the design. */
export default function ShopAnimation({ event, view, onDone }: AnimationProps) {
  const [scene] = useState(() =>
    event.kind === "shopBought" ? read(event, view) : null,
  );
  const reduced = useState(reducedMotion)[0];

  useEffect(() => {
    if (scene) return;
    onDone();
  }, [scene, onDone]);

  if (!scene) return null;
  return reduced ? (
    <Still scene={scene} onDone={onDone} />
  ) : (
    <Scene scene={scene} onDone={onDone} />
  );
}

type SceneData = NonNullable<ReturnType<typeof read>>;

/** Everything drawn, frozen at mount: the buyer before, the card, the price. */
function read(event: Bought, view: AnimationProps["view"]) {
  const earned = view.events.find(
    (e) =>
      e.id > event.id &&
      e.kind === "cardEarned" &&
      e.source === "shop" &&
      e.player === event.player,
  );
  const player = view.players.find((p) => p.id === event.player);
  if (earned?.kind !== "cardEarned" || !player) return null;

  const price = view.settings.shopPrices[event.option];
  const next = view.phase.kind === "shop";
  // `giveCard` appended the bought card; the discard goes back where it was.
  const hand: PublicCard[] = player.hand.slice(0, -1);
  if (event.discardedIndex !== null && event.discarded)
    hand.splice(event.discardedIndex, 0, event.discarded);

  return {
    before: { ...player, score: player.score + price, hand },
    prices: view.settings.shopPrices,
    option: event.option,
    discardedIndex: event.discardedIndex,
    card: earned.card,
    score: player.score,
    price,
    next,
    nextRound: next ? view.roundNumber + 1 : view.roundNumber,
    // anim-shop-skip's "Fecha a loja" plays at the end, on these parts; a
    // notice after it keeps the veil.
    closes: closesShop(event, view) || noticeFollows(event, view),
    keepVeil: noticeFollows(event, view),
  };
}

const hold = ({ next, card }: SceneData) => shopHold(next, card.faceDown);

function Result({ scene, score }: { scene: SceneData; score: number }) {
  return (
    <ShopBought
      playerName={scene.before.name}
      option={scene.option}
      card={scene.card}
      score={score}
      price={scene.price}
      nextRound={scene.nextRound}
    />
  );
}

function Still({ scene, onDone }: { scene: SceneData; onDone: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onDone, hold(scene) * 1000);
    return () => clearTimeout(timer);
  }, [scene, onDone]);
  return (
    <div className="absolute -inset-x-(--bleed) inset-y-0">
      <Result scene={scene} score={scene.score} />
    </div>
  );
}

function Scene({ scene, onDone }: { scene: SceneData; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const shopRef = useRef<HTMLDivElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const fly = useRef<HTMLDivElement>(null);
  const spin = useRef<HTMLDivElement>(null);
  const big = useRef<HTMLDivElement>(null);
  const small = useRef<HTMLDivElement>(null);
  const tag = useRef<HTMLDivElement>(null);
  const { card, option, discardedIndex, price, score, closes, keepVeil } =
    scene;
  const full = discardedIndex !== null;
  const defense = card.faceDown;

  useLayoutEffect(() => {
    const layer = root.current;
    const shopRoot = shopRef.current?.firstElementChild;
    const result = resultRef.current?.firstElementChild;
    if (!layer || !shopRoot || !result || !fly.current) return;
    const { play, after, stop } = timeline();
    const kids = (el: Element | null | undefined) => [...(el?.children ?? [])];

    // --- The shop copy's parts, found as `Shop` renders them
    const header = [...shopRoot.querySelectorAll("span")].find(
      (el) => el.textContent === scene.before.name,
    )?.parentElement?.parentElement;
    const ring = shopRoot.querySelector('[role="timer"]')?.parentElement;
    let row = shopRoot.querySelector(
      `[aria-label="${t("ui-card.back.common")}"]`,
    )?.parentElement;
    while (row && row.children.length !== 4) row = row.parentElement;
    const columns = kids(row);
    const divider = row?.nextElementSibling;
    const handRow = divider?.nextElementSibling;
    const handKids = kids(handRow);
    const held = handKids.slice(0, scene.before.hand.length);
    const empty = handKids.filter(
      (el) => el.getAttribute("aria-label") === t("ui-shop.empty"),
    );
    const note = full ? handKids[handKids.length - 2] : null;
    const actions = handRow?.lastElementChild;
    const floor = shopRoot.children[1];

    // --- The result copy's parts, as `ShopBought` renders them
    const [backdrop, resultFloor] = kids(result);
    const info = resultFloor?.firstElementChild;
    const [line, total] = kids(info?.firstElementChild);
    const [scoreEl, delta] = kids(total);
    const texts = kids(info).slice(1);
    const resultCard = result.lastElementChild;
    const headerScore = header?.querySelector("b");

    // --- Boxes, measured before anything moves
    const chosen = columns[options.indexOf(option)];
    const chosenCard = chosen?.querySelector('[role="group"], button');
    const from = chosenCard && toLayer(chosenCard, layer);
    const to = resultCard && toLayer(resultCard, layer);
    const discarded = full ? held[discardedIndex] : undefined;
    const slotEl = discarded ?? empty[0];
    const slot = slotEl && toLayer(slotEl, layer);
    if (!from || !to || !slot || !scoreEl || !total || !handRow || !row) {
      onDone();
      return;
    }
    // The score's way from the header to the result, centre to centre
    const scoreBox = toLayer(scoreEl, layer);
    const handBox = toLayer(handRow, layer);
    // The options fly off the top: 620 px past it, from wherever the row sits
    const offTop = -(toLayer(row, layer).y + 620);
    const headerBox = headerScore ? toLayer(headerScore, layer) : scoreBox;
    const dx = headerBox.x + headerBox.w / 2 - (scoreBox.x + scoreBox.w / 2);
    const dy = headerBox.y + headerBox.h / 2 - (scoreBox.y + scoreBox.h / 2);
    const gold = headerScore ? getComputedStyle(headerScore).color : "";
    const white = getComputedStyle(scoreEl).color;
    // The fly's transform for a card centred on (cx, cy), w wide, from the canvas' top-left.
    const at = (cx: number, cy: number, w: number): Keyframe => {
      const s = w / CARD_W;
      return {
        transform: `translate(${cx - w / 2}px, ${cy - (CARD_H * s) / 2}px) scale(${s})`,
      };
    };
    const center = (b: Box, k = 1, dy = 0) =>
      at(b.x + b.w / 2, b.y + b.h / 2 + dy, b.w * k);

    // The fly stands in for the result's own card all the way to the hand.
    if (resultCard instanceof HTMLElement) resultCard.style.opacity = "0";

    // --- Sai (full hand only): the discard lifts, then falls out of its slot
    if (discarded) {
      // The emptied slot shows the well under the card that leaves.
      discarded.classList.add(...shopStyles().slot().split(" "));
      const [gone, mark] = kids(discarded);
      for (const el of [gone, mark]) {
        track(play, el, { translate: "0 0" }, [
          [0, 0.2, { translate: "0 -22px" }, out],
          [0.45, 0.42, { translate: `0 ${DOWN + 40}px` }, inn],
        ]);
        track(play, el, { rotate: "0deg" }, [
          [0.45, 0.42, { rotate: "-14deg" }, inn],
        ]);
        track(play, el, { opacity: 1 }, [[0.87, 0, { opacity: 0 }, lin]]);
      }
      track(play, mark, { scale: 1 }, [
        [0, 0.14, { scale: 1.35 }, out],
        [0.14, 0.2, { scale: 1 }, io],
      ]);
      // It falls turning with the card, about the card's centre.
      if (gone && mark instanceof HTMLElement) {
        const c = toLayer(gone, layer);
        const m = toLayer(mark, layer);
        after(0.45, () => {
          mark.style.transformOrigin = `${c.x + c.w / 2 - m.x}px ${c.y + c.h / 2 - m.y}px`;
        });
      }
      held.forEach((el, i) => {
        if (i !== discardedIndex)
          track(play, el.children[1], { scale: 1, opacity: 1 }, [
            [0.1, 0.18, { scale: 0.2, opacity: 0 }, inn],
          ]);
      });
      track(play, note, { opacity: 1 }, [[0.1, 0.2, { opacity: 0 }, inn]]);
    } else {
      // Escolhe: the chosen card grows a little
      track(play, chosenCard?.parentElement, { scale: 1 }, [
        [0, 0.2, { scale: 1.045 }, out],
      ]);
    }
    track(play, ring, { scale: 1, opacity: 1 }, [
      [0.1, 0.2, { scale: 0.5, opacity: 0 }, inn],
    ]);

    // --- The table clears
    const { a, m, flipAt, z, e, q, end } = shopSteps(
      full,
      price,
      scene.next,
      defense,
    );
    // "Fecha a loja" from the end: each step below that uses `close` adds it
    // to a track that already moves that part.
    const close = (steps: Step[]) => (closes ? steps : []);
    // No opacity at the start: a faded "fica com" fades from where it is.
    const go = (
      el: Element | null | undefined,
      at: number,
      dx: number,
      dy: number,
      d = 0.22,
    ) =>
      track(play, el, { translate: "0 0" }, [
        [at, d, { translate: `${dx}px ${dy}px`, opacity: 0 }, inn],
      ]);
    const others = options.filter((o) => o !== option);
    others.forEach((o, j) => {
      const i = options.indexOf(o);
      const left = i < 2;
      const at = a + 0.08 + j * 0.06;
      track(
        play,
        columns[i]?.firstElementChild,
        { translate: "0 0", rotate: "0deg" },
        [
          [
            at,
            0.4,
            {
              translate: `${left ? -60 : 60}px ${offTop}px`,
              rotate: `${left ? -5 : 5}deg`,
            },
            inn,
          ],
        ],
      );
      go(columns[i]?.lastElementChild, at, 0, 14, 0.2);
    });
    go(chosen?.lastElementChild, a, 0, 14, 0.2);
    go(divider, a, 0, 0, 0.2);
    go(actions, a, 90, 0, 0.25);
    go(header, a, 0, -24, 0.22);
    track(play, headerScore, { opacity: 1 }, [[a, 0, { opacity: 0 }, lin]]);

    // Vai para a mão, timed from the price

    // The hand drops below the table and comes back for the new card
    held
      .filter((_, i) => i !== discardedIndex)
      .forEach((el, i) => {
        const down = a + i * 0.04;
        const up = q + 0.1 + i * 0.05;
        track(play, el, { translate: "0 0" }, [
          [down, 0.32, { translate: `0 ${DOWN}px` }, inn],
          [up, 0, { translate: `0 ${DOWN}px` }, lin],
          [up, 0.4, { translate: "0 0" }, out],
          ...close([[end + i * 0.04, 0.32, { translate: `0 ${DOWN}px` }, inn]]),
        ]);
        track(play, el, { opacity: 1 }, [
          [down + 0.32, 0, { opacity: 0 }, lin],
          [up, 0, { opacity: 1 }, lin],
          ...close([[end + i * 0.04 + 0.32, 0, { opacity: 0 }, lin]]),
        ]);
      });
    for (const el of discarded ? [discarded] : empty) {
      const i = handKids.indexOf(el);
      track(play, el, { opacity: 1 }, [
        [a + 0.25 + i * 0.04, 0.15, { opacity: 0 }, lin],
        [q + 0.3 + i * 0.04, 0.15, { opacity: 1 }, lin],
        ...close([[end + 0.25 + i * 0.04, 0.15, { opacity: 0 }, lin]]),
      ]);
    }

    // The table narrows to the result's, which fades in over it
    track(play, floor, { height: "492px" }, [
      [a + 0.2, 0.5, { height: "404px" }, io],
    ]);
    for (const el of [backdrop, resultFloor])
      track(play, el, { opacity: 0 }, [[a + 0.2, 0.5, { opacity: 1 }, io]]);

    // --- The card comes forward and turns over in the middle
    track(play, chosenCard?.parentElement, { opacity: 1 }, [
      [m, 0, { opacity: 0 }, lin],
    ]);
    // Its price tag fades as it leaves; it takes the hand look as it drops in.
    track(play, tag.current, { opacity: 1 }, [[m, 0.2, { opacity: 0 }, io]]);
    track(play, big.current, { opacity: 1 }, [
      [q + 0.2, 0.65, { opacity: 0 }, io],
    ]);
    track(play, small.current, { opacity: 0 }, [
      [q + 0.2, 0.65, { opacity: 1 }, io],
    ]);
    const start = full ? 1 : 1.045;
    track(play, fly.current, { ...center(from, start), opacity: 0 }, [
      [m, 0, { ...center(from, start), opacity: 1 }, lin],
      [m, 0.75, { ...center(to), opacity: 1 }, io],
      [q + 0.2, 0, { ...center(to), opacity: 1 }, lin],
      [q + 0.2, 0.65, { ...center(slot), opacity: 1 }, io],
      [q + 0.85, 0.09, { ...center(slot, 1.03, -4), opacity: 1 }, out],
      [q + 0.94, 0.14, { ...center(slot), opacity: 1 }, io],
      ...close([
        [
          end + held.length * 0.04,
          0.32,
          { ...center(slot, 1, DOWN), opacity: 1 },
          inn,
        ],
        [
          end + held.length * 0.04 + 0.32,
          0,
          { ...center(slot, 1, DOWN), opacity: 0 },
          lin,
        ],
      ]),
    ]);
    // In the middle it turns slowly, and it lands flat
    track(play, fly.current, { "--idle-card": 0 }, [
      [m + 0.75, 0.8, { "--idle-card": 1 }, io],
      [q + 0.2, 0.65, { "--idle-card": 0 }, io],
    ]);
    if (!defense)
      track(
        play,
        spin.current,
        { transform: "perspective(1800px) rotateY(180deg)" },
        [
          [
            flipAt,
            0.65,
            { transform: "perspective(1800px) rotateY(360deg)" },
            io,
          ],
        ],
      );

    // --- The result: its line, then the price counting off the score
    // At q it slides right, clear of the hand; the number stays inside the
    // canvas, where the design's +180 px would push this full-width row out.
    track(play, line, { translate: "40px 0", opacity: 0 }, [
      [m + 0.7, 0.4, { translate: "0 0", opacity: 1 }, out],
      [q, 0.4, { translate: "180px 0", opacity: 1 }, io],
    ]);
    // The score leaves the header and becomes the result's big number
    const g = a + (defense ? 0.55 : 0.45);
    track(play, scoreEl, { opacity: 0 }, [[a, 0, { opacity: 1 }, lin]]);
    track(play, total, { translate: `${dx}px 0` }, [
      [g, 0.5, { translate: "0 0" }, out],
    ]);
    const landed = { translate: "0 0", scale: 1, color: white };
    track(
      play,
      scoreEl,
      { translate: `0 ${dy}px`, scale: 0.375, color: gold },
      [
        [g, 0.6, landed, io],
        [e, 0, { ...landed, scale: 1.28 }, lin],
        [e, 0.28, landed, out],
      ],
    );
    track(play, delta, { scale: 1.7, opacity: 0 }, [
      [z, 0.25, { scale: 1, opacity: 1 }, out],
    ]);
    texts.forEach((el, i) => {
      const at = e + (i === 0 ? 0.2 : 0.65);
      track(play, el, { translate: "0 18px", opacity: 0 }, [
        [at, 0.4, { translate: "0 0", opacity: 1 }, out],
        [q, 0.22, { translate: "0 10px", opacity: 0 }, inn],
      ]);
    });
    // The row moves down to the table beside the hand. The result's backdrop
    // and table give way to the shop's, the same by now, so the hand shows.
    track(play, info?.firstElementChild, { translate: "0 0" }, [
      [
        q,
        0.4,
        {
          translate: `0 ${handBox.y + handBox.h / 2 - (scoreBox.y + scoreBox.h / 2)}px`,
        },
        io,
      ],
    ]);
    track(play, backdrop, {}, [[q, 0, { visibility: "hidden" }, lin]]);
    track(play, resultFloor, {}, [
      [
        q,
        0,
        {
          backgroundImage: "none",
          backgroundColor: "transparent",
          borderTopColor: "transparent",
          boxShadow: "none",
        },
        lin,
      ],
    ]);

    // The count follows the scene's own clock, so it keeps to z + 0.3.
    const clock = fly.current.getAnimations()[0];
    let frame = 0;
    const count = () => {
      const s = Number(clock?.currentTime ?? 0) / 1000 - (z + 0.3);
      const p = price > 0 ? Math.min(1, Math.max(0, s / (price * 0.13))) : 1;
      if (scoreEl)
        scoreEl.textContent = String(Math.round(score + price - price * p));
      if (p < 1) frame = requestAnimationFrame(count);
    };
    frame = requestAnimationFrame(count);

    if (closes) {
      // The result's row and the table leave, then the veil lifts.
      track(play, info, { translate: "0 0", opacity: 1 }, [
        [end, 0.22, { translate: "0 14px", opacity: 0 }, inn],
      ]);
      track(play, floor, { translate: "0 0" }, [
        [end + 0.4, 0.45, { translate: "0 560px" }, inn],
      ]);
      if (!keepVeil)
        track(play, shopRoot.firstElementChild, { opacity: 1 }, [
          [end + 0.6, 0.4, { opacity: 0 }, lin],
        ]);
    }
    after(closes ? end + SHOP_CLOSE : end, onDone);
    return () => {
      stop();
      cancelAnimationFrame(frame);
    };
  }, [
    scene,
    onDone,
    full,
    discardedIndex,
    option,
    price,
    score,
    defense,
    closes,
    keepVeil,
  ]);

  // The card as it ends: detail size, and the hand look over it for the drop.
  const front = (
    <>
      <div ref={big}>
        <Card card={card} size="detail" idle="shown" />
      </div>
      <div
        ref={small}
        className="absolute left-0"
        // A zoomed element's own lengths are zoomed too.
        style={{ top: (CARD_H / HAND_ZOOM - HAND_H) / 2, zoom: HAND_ZOOM }}
      >
        <Card card={card} idle="shown" />
      </div>
    </>
  );
  // The option's price, placed as on the shop's card
  const priceTag = (
    <div
      ref={tag}
      className="absolute top-0 left-0"
      style={{ width: HAND_W, height: HAND_H, zoom: HAND_ZOOM }}
    >
      {/* Dimmed only for a tag that doesn't turn: it flies flat */}
      <div
        className={shopStyles({ rare: option === "rare", dimmed: true }).tag()}
      >
        {t("ui-shop.price", { n: price })}
      </div>
    </div>
  );

  return (
    <div ref={root} className="absolute inset-0">
      <div ref={shopRef} className="absolute -inset-x-(--bleed) inset-y-0">
        <Shop
          player={scene.before}
          prices={scene.prices}
          option={full ? option : null}
          timer={frozenTimer}
          now={0}
        />
      </div>
      <div ref={resultRef} className="absolute -inset-x-(--bleed) inset-y-0">
        <Result scene={scene} score={score + price} />
      </div>
      <div
        ref={fly}
        className="absolute opacity-0"
        style={{
          left: 0,
          top: 0,
          width: CARD_W,
          height: CARD_H,
          transformOrigin: "0 0",
        }}
      >
        {defense ? (
          <div className="relative">
            {front}
            {priceTag}
          </div>
        ) : (
          <div ref={spin} className="relative transform-3d">
            <div className="relative backface-hidden">{front}</div>
            <div className="absolute inset-0 rotate-y-180 backface-hidden">
              <Card card={{ faceDown: true, back: option }} size="detail" />
              {priceTag}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
