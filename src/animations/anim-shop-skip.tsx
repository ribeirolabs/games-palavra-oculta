import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";

import { isBroke } from "../components/Shop/broke";
import { ContinueIcon, Shop } from "../components/Shop/Shop";
import { shop as shopStyles } from "../components/Shop/variants";
import type {
  PublicGameEvent,
  PublicPlayer,
  PublicTimer,
  PublicView,
  ShopOption,
} from "../engine/types";
import { t } from "../i18n";
import type { AnimationProps } from ".";
import {
  closesShop,
  NOTICE_AFTER_VEIL,
  NOTICE_IN,
  NOTICE_OUT,
  NOTICE_RISE,
  noticeCloses,
  noticeFollows,
  noticeFrom,
  noticeSeconds,
  skipSeconds,
  TAP,
  VEIL_IN,
} from "./anim-shop-skip.timing";
import {
  ease,
  reducedMotion,
  timeline,
  toLayer,
  track,
  type Play,
} from "./motion";

const { out, io, inn, back } = ease;
const lin = "linear";

/** The hand's drop below the table, as in the design. */
const DOWN = 330;
const options = ["defense", "common", "uncommon", "rare"] as const;
const DIM = "brightness(0.36) saturate(0.6)";
const LIT = "brightness(1) saturate(1)";

/** A shop clock at `left` seconds: the skipper's is gone from the view. */
const clock = (left: number): PublicTimer => ({
  id: "anim",
  kind: "shop",
  owner: null,
  durationMs: 15000,
  endsAt: left * 1000,
  remainingMs: left * 1000,
});

type Skipped = Extract<
  PublicGameEvent,
  { kind: "shopSkipped" | "shopContinued" }
>;
type Prices = Record<ShopOption, number>;

/**
 * The shop's skips, a purchase's Continuar and its end, the design's "Pula e passa a vez", "Sem
 * pontos, um depois do outro", "Ninguém pode comprar" and "Ninguém mais pode
 * comprar". Every copy takes its player from a `PublicView`.
 */
export default function ShopSkipAnimation({
  event,
  view,
  before,
  onDone,
}: AnimationProps) {
  const [scene] = useState(() => read(event, view, before ?? null));
  const reduced = useState(reducedMotion)[0];

  useEffect(() => {
    if (scene && !reduced) return;
    onDone();
  }, [scene, reduced, onDone]);

  if (!scene || reduced) return null;
  if (scene.kind === "skip") return <Skip scene={scene} onDone={onDone} />;
  return <NoticeIn scene={scene} onDone={onDone} />;
}

/** Everything drawn, frozen at mount. `before` is the view before the action. */
function read(e: PublicGameEvent, view: PublicView, before: PublicView | null) {
  const prices = view.settings.shopPrices;
  if (e.kind !== "shopSkipped" && e.kind !== "shopContinued") return null;
  if (e.player !== null) return readSkip(e, view, prices);
  const from = noticeFrom(e, view, before);
  // Mid-shop, the last shopper's table is still up: it closes first. The
  // skipper, or whoever was shopping before the action.
  const skipped = view.events.find(
    (x) => x.id < e.id && x.kind === "shopSkipped" && x.player !== null,
  );
  const phase = before?.phase;
  const id =
    skipped?.kind === "shopSkipped"
      ? skipped.player
      : phase?.kind === "shop"
        ? phase.order[phase.index]
        : undefined;
  const shopper =
    from === "shop"
      ? (before?.players ?? view.players).find((p) => p.id === id)
      : undefined;
  const bought = phase?.kind === "shop" ? phase.bought : undefined;
  return {
    kind: "noticeIn" as const,
    from,
    length: noticeSeconds(from),
    shopper: shopper && copyOf(shopper, prices, bought),
    prices,
  };
}

/** A player's table: no clock for a broke one, nor after a purchase. */
const copyOf = (
  player: PublicPlayer,
  prices: Prices,
  bought?: ShopOption,
  left = 12,
): Copy => ({
  player,
  timer: bought || isBroke(player, prices) ? null : clock(left),
  bought,
});

function readSkip(event: Skipped, view: PublicView, prices: Prices) {
  const skipper = view.players.find((p) => p.id === event.player);
  const { phase } = view;
  const next =
    phase.kind === "shop"
      ? view.players.find((p) => p.id === phase.order[phase.index])
      : undefined;
  return {
    kind: "skip" as const,
    length: skipSeconds(event, view, false),
    skipper:
      skipper &&
      copyOf(
        skipper,
        prices,
        event.kind === "shopContinued" ? event.option : undefined,
      ),
    next:
      noticeFollows(event, view) || !next
        ? undefined
        : copyOf(next, prices, undefined, 15),
    closes: closesShop(event, view),
    prices,
  };
}

type SkipScene = ReturnType<typeof readSkip>;
type NoticeInScene = Extract<
  NonNullable<ReturnType<typeof read>>,
  { kind: "noticeIn" }
>;
interface Copy {
  player: PublicPlayer;
  timer: PublicTimer | null;
  /** What they bought: the table as it waits for Continuar. */
  bought?: ShopOption;
}

/** A `Shop` copy on the canvas, wide as the stage. */
function ShopCopy({
  copy,
  prices,
  copyRef,
}: {
  copy: Copy;
  prices: Prices;
  copyRef: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div ref={copyRef} className="absolute -inset-x-(--bleed) inset-y-0">
      <Shop
        player={copy.player}
        prices={prices}
        option={null}
        bought={copy.bought}
        timer={copy.timer}
        now={0}
      />
    </div>
  );
}

/** A copy's parts, found as `Shop` renders them. */
function parts(copy: HTMLElement | null, player: PublicPlayer) {
  const root = copy?.firstElementChild;
  const kids = (el: Element | null | undefined) => [...(el?.children ?? [])];
  const [backdrop, floor, header] = kids(root);
  const hand = root?.lastElementChild;
  const divider = hand?.previousElementSibling;
  const row = divider?.previousElementSibling;
  const handKids = kids(hand);
  const held = handKids.slice(0, player.hand.length);
  const actions = hand?.lastElementChild;
  return {
    backdrop,
    floor,
    header,
    divider,
    row,
    ring: root?.querySelector('[role="timer"]')?.parentElement,
    cards: kids(row).map((col) => col.firstElementChild),
    keeps: kids(row).map((col) => col.lastElementChild),
    held,
    slots: handKids.filter(
      (el) => el.getAttribute("aria-label") === t("ui-shop.empty"),
    ),
    // "Mão cheia", between the cards and Pular
    note: handKids.find(
      (el) => !held.includes(el) && el !== actions && !el.hasAttribute("role"),
    ),
    actions,
    skip: actions?.lastElementChild,
  };
}
type Parts = ReturnType<typeof parts>;

/** Fades out, moving by (dx, dy), as the design's `go`. */
const go = (
  play: Play,
  el: Element | null | undefined,
  at: number,
  dx = 0,
  dy = 0,
  d = 0.22,
) =>
  track(play, el, { translate: "0 0", opacity: 1 }, [
    [at, d, { translate: `${dx}px ${dy}px`, opacity: 0 }, inn],
  ]);

/** A button's press: in, a little past, and back. */
const tap = (play: Play, el: Element | null | undefined, at = 0) =>
  track(play, el, { scale: 1 }, [
    [at, 0.1, { scale: 0.9 }, out],
    [at + 0.1, 0.22, { scale: 1.12 }, out],
    [at + 0.32, 0.2, { scale: 1 }, io],
  ]);

/** "Fecha a loja" from `e`: the table leaves and, unless a notice follows, the veil lifts. */
function closeTable(
  play: Play,
  p: Parts,
  layer: HTMLElement,
  e: number,
  keepVeil: boolean,
) {
  track(play, p.ring, { scale: 1, opacity: 1 }, [
    [e, 0.2, { scale: 0.5, opacity: 0 }, inn],
  ]);
  // The options fly off the top: 620 px past it, from wherever the row sits
  const offTop = p.row ? -(toLayer(p.row, layer).y + 620) : -1080;
  p.cards.forEach((card, i) => {
    const left = i < 2;
    const at = e + 0.08 + i * 0.06;
    track(play, card, { translate: "0 0", rotate: "0deg" }, [
      [
        at,
        0.4,
        {
          translate: `${left ? -60 : 60}px ${offTop}px`,
          rotate: `${left ? -5 : 5}deg`,
        },
        inn,
      ],
    ]);
    go(play, p.keeps[i], at, 0, 14, 0.2);
  });
  go(play, p.header, e, 0, -24);
  go(play, p.divider, e);
  go(play, p.actions, e, 90);
  go(play, p.note, e);
  p.held.forEach((el, i) =>
    track(play, el, { translate: "0 0", opacity: 1 }, [
      [e + i * 0.04, 0.32, { translate: `0 ${DOWN}px` }, inn],
      [e + i * 0.04 + 0.32, 0, { opacity: 0 }, lin],
    ]),
  );
  p.slots.forEach((el, i) =>
    track(play, el, { opacity: 1 }, [
      [e + 0.25 + i * 0.04, 0.15, { opacity: 0 }, lin],
    ]),
  );
  track(play, p.floor, { translate: "0 0" }, [
    [e + 0.4, 0.45, { translate: "0 560px" }, inn],
  ]);
  if (!keepVeil)
    track(play, p.backdrop, { opacity: 1 }, [
      [e + 0.6, 0.4, { opacity: 0 }, lin],
    ]);
}

/** One player's row gives way to the next's, from `t`: `b` is drawn over `a`. */
function roll(
  play: Play,
  a: Parts,
  b: Parts,
  ab: [Copy, Copy],
  prices: Prices,
  t: number,
) {
  // The table, the options and Pular are the skipper's; only the rows change.
  // A purchase took the options off, so then they come in with the rows.
  const bought = ab[0].bought !== undefined;
  const same = [b.divider, b.actions, ...b.cards];
  for (const el of [b.backdrop, b.floor, ...(bought ? [] : same)])
    if (el instanceof HTMLElement) el.style.visibility = "hidden";
  const outOf = (el: Element | null | undefined, at: number) =>
    track(play, el, { translate: "0 0", opacity: 1 }, [
      [at, 0.2, { translate: "0 -26px", opacity: 0 }, inn],
    ]);
  const into = (el: Element | null | undefined, at: number) =>
    track(play, el, { translate: "0 24px", opacity: 0 }, [
      [at, 0.24, { translate: "0 0", opacity: 1 }, out],
    ]);
  if (bought) {
    outOf(a.actions, t);
    for (const el of [b.divider, b.actions]) into(el, t + 0.2);
    b.cards.forEach((el, i) => into(el, t + 0.2 + i * 0.07));
  }
  outOf(a.header, t);
  into(b.header, t + 0.2);
  const [from, to] = ab.map(({ player }) =>
    options.map((o) => prices[o] > player.score),
  );
  options.forEach((_, i) => {
    const u = t + 0.2 + i * 0.07;
    outOf(a.keeps[i], u);
    into(b.keeps[i], u + 0.2);
    if (!bought && from![i] !== to![i])
      track(play, a.cards[i], { filter: from![i] ? DIM : LIT }, [
        [u, 0.35, { filter: to![i] ? DIM : LIT }, io],
      ]);
  });

  // The hands swap: the skipper's drops, the next one's comes up.
  a.held.forEach((el, i) =>
    track(play, el, { translate: "0 0", opacity: 1 }, [
      [t + 0.1 + i * 0.04, 0.32, { translate: `0 ${DOWN}px` }, inn],
      [t + 0.42 + i * 0.04, 0, { opacity: 0 }, lin],
    ]),
  );
  b.held.forEach((el, i) =>
    track(play, el, { translate: `0 ${DOWN}px`, opacity: 0 }, [
      [t + 0.5 + i * 0.05, 0, { opacity: 1 }, lin],
      [t + 0.5 + i * 0.05, 0.45, { translate: "0 0", opacity: 1 }, out],
    ]),
  );
  // The next one's empty wells show once the old cards are down.
  for (const el of b.slots)
    track(play, el, { opacity: 0 }, [[t + 0.5, 0, { opacity: 1 }, lin]]);
  go(play, a.note, t + 0.1, 0, 0, 0.2);
  track(play, b.note, { opacity: 0 }, [[t + 0.5, 0.3, { opacity: 1 }, out]]);

  // The clock: back to 15, gone for a broke player, or back in for a payer.
  const [paid, pays] = ab.map((c) => c.timer !== null);
  if (paid && pays) {
    track(play, a.ring, { opacity: 1 }, [[t + 0.1, 0.5, { opacity: 0 }, io]]);
    track(play, b.ring, { opacity: 0 }, [[t + 0.1, 0.5, { opacity: 1 }, io]]);
  } else if (paid)
    track(play, a.ring, { scale: 1, opacity: 1 }, [
      [t, 0.2, { scale: 0.5, opacity: 0 }, inn],
    ]);
  else if (pays)
    track(play, b.ring, { scale: 0.3, opacity: 0 }, [
      [t + 0.5, 0.35, { scale: 1, opacity: 1 }, back],
    ]);
}

function Skip({ scene, onDone }: { scene: SkipScene; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const a = useRef<HTMLDivElement>(null);
  const b = useRef<HTMLDivElement>(null);
  const { skipper, next, prices, closes, length } = scene;

  useLayoutEffect(() => {
    const { play, after, stop } = timeline();
    after(length, onDone);
    const layer = root.current;
    if (!skipper || !layer) return stop;
    const pa = parts(a.current, skipper.player);
    tap(play, pa.skip);
    if (closes) closeTable(play, pa, layer, TAP, false);
    else if (next)
      roll(
        play,
        pa,
        parts(b.current, next.player),
        [skipper, next],
        prices,
        TAP,
      );
    return stop;
  }, [skipper, next, prices, closes, length, onDone]);

  // The skipper left: nothing to draw, but the scene keeps its length.
  if (!skipper) return null;
  return (
    <div ref={root} className="absolute inset-0">
      <ShopCopy copy={skipper} prices={prices} copyRef={a} />
      {next && !closes && <ShopCopy copy={next} prices={prices} copyRef={b} />}
    </div>
  );
}

/** The "nobody can buy" notice on its veil, Continuar in Pular's look. */
export function ShopNotice() {
  const s = shopStyles();
  return (
    <div className="absolute inset-x-0 top-100.5 text-center font-ui">
      <div className={s.title()}>{t("shop-leave-rules.nobodyCanBuy")}</div>
      <div className={s.points()}>{t("shop-leave-rules.roundStarts")}</div>
      <div className="mt-11 flex justify-center">
        <div className={s.skip()}>
          {t("shop-leave-rules.continue")}
          <ContinueIcon />
        </div>
      </div>
    </div>
  );
}

/** The veil and the notice, over the stage. */
function NoticeLayer({
  veil,
  notice,
}: {
  /** None when a closing table's own veil is under it. */
  veil?: RefObject<HTMLDivElement | null>;
  notice: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div className="absolute -inset-x-(--bleed) inset-y-0">
      {veil && <div ref={veil} className={shopStyles().backdrop()} />}
      <div ref={notice}>
        <ShopNotice />
      </div>
    </div>
  );
}

/** The notice comes in, then wire-shop's resting one takes over. It never plays "Fecha a loja". */
function NoticeIn({
  scene,
  onDone,
}: {
  scene: NoticeInScene;
  onDone: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const notice = useRef<HTMLDivElement>(null);
  const { from, shopper, length } = scene;

  useLayoutEffect(() => {
    const layer = root.current;
    if (!layer) return;
    const { play, after, stop } = timeline();
    let at = 0;
    if (from === "opening") {
      track(play, veil.current, { opacity: 0 }, [
        [0, VEIL_IN, { opacity: 1 }, lin],
      ]);
      at = NOTICE_AFTER_VEIL;
    } else if (shopper) {
      closeTable(play, parts(copy.current, shopper.player), layer, 0, true);
      at = NOTICE_IN;
    }
    track(play, notice.current, { translate: "0 30px", opacity: 0 }, [
      [at, NOTICE_RISE, { translate: "0 0", opacity: 1 }, out],
    ]);
    after(length, onDone);
    return stop;
  }, [from, shopper, length, onDone]);

  return (
    <div ref={root} className="absolute inset-0">
      {shopper && (
        <ShopCopy copy={shopper} prices={scene.prices} copyRef={copy} />
      )}
      <NoticeLayer veil={shopper ? undefined : veil} notice={notice} />
    </div>
  );
}

/** Continuar: its tap, the notice rising away and the veil lifting. */
function NoticeOut({ onDone }: { onDone: () => void }) {
  const veil = useRef<HTMLDivElement>(null);
  const notice = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const { play, after, stop } = timeline();
    const button = notice.current?.querySelector(
      ":scope > * > :last-child > *",
    );
    tap(play, button);
    go(play, notice.current, 0.5, 0, -24);
    track(play, veil.current, { opacity: 1 }, [
      [0.6, 0.4, { opacity: 0 }, lin],
    ]);
    after(NOTICE_OUT, onDone);
    return stop;
  }, [onDone]);

  return (
    <div data-part="notice-exit" className="absolute inset-0">
      <NoticeLayer veil={veil} notice={notice} />
    </div>
  );
}

/**
 * Continuar's action sends no event, so this watches the views: once the
 * notice was up and the shop is over, it plays the exit over the round.
 */
export function ShopNoticeExit({ view }: { view: PublicView }) {
  const [last, setLast] = useState(view);
  const [exits, setExits] = useState(0);
  const [done, setDone] = useState(0);
  if (last !== view) {
    setLast(view);
    if (noticeCloses(last, view) && !reducedMotion()) setExits(exits + 1);
  }
  const onDone = useCallback(() => setDone(exits), [exits]);
  return exits > done ? <NoticeOut key={exits} onDone={onDone} /> : null;
}
