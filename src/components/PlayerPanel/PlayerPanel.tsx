import {
  Children,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  MARK_CLOSES_AT,
  MARK_EXIT,
  MARK_GONE_AT,
  type LeavingMark,
} from "../../animations/mark-exit.timing";
import { ease } from "../../animations/motion";
import {
  landsAt,
  moves,
  onSlideTime,
  dip,
  SLIDE,
  travelOf,
  type TurnSlide,
} from "../../animations/turn-slide.timing";

import { config } from "../../engine/config";
import { timeLeft } from "../../engine/timer";
import type { PlayerId, PublicPlayer, PublicTimer } from "../../engine/types";
import { t } from "../../i18n";
import { Card } from "../Card/Card";
import { CardArt } from "../CardArt/CardArt";
import { inStep, MINI_APART, PLAYERS_APART } from "../idle";
import { marksOf, timelineNow } from "../marks";
import { TurnTimer } from "../TurnTimer/TurnTimer";
import { AwayIcon, GuessIcon, LetterIcon } from "./icons";
import { panel } from "./variants";

export interface PlayerPanelProps {
  /** With the marks that are leaving it, from `useMarkExits`. */
  player: PublicPlayer & { leaving?: LeavingMark[] };
  layout: "tv" | "admin";
  /** From PublicView.turn and nextPlayer. */
  role?: "current" | "next";
  /** Settings.maxWrongLetters; null hides the wrong-letter counter. */
  maxWrongLetters: number | null;
  /** TV current panel only. */
  turnTimer?: PublicTimer | null;
  /** TV current panel only: the plate's motion, for the bar. */
  slide?: TurnSlide | null;
  now?: number;
  /** A StreakTray, or nothing. */
  streak?: ReactNode;
  /** Admin only: replaces the role label in a moment, e.g. "Pulou", "Comprou, −2". */
  note?: string;
  /** Admin only: this player is choosing a defense ("Responde agora"). */
  answering?: boolean;
  /** Admin only: this player is guessing with Cut In; the text comes from `note`. */
  guessing?: boolean;
  /** Admin only: shorter in a window up to 860 px high, for seven or more players. */
  dense?: boolean;
  /** TV only: its place in the row, so its cards' motion at rest is out of step with the others'. */
  place?: number;
  /** When given, every card in the panel opens its details. A played Double isn't one: it left the hand. */
  onCardClick?: (index: number) => void;
  /**
   * On the TV, the row's plate is sliding: the panel draws its stone in a
   * layer under it, and the current one leaves its wood, light and bar to the
   * plate. In the admin's list, the list draws the current row's wood.
   */
  plated?: boolean;
  /** TV only: the plate set off from or to this player, whose look was `was` until then. */
  swap?: { slide: TurnSlide; was: "current" | undefined };
  /** A copy of the panel's look before the swap, over its real one: no stone, no clicks. */
  copy?: boolean;
}

/** From this many seconds left, the panel shakes twice as hard. */
const LAST_SECONDS = 3;

type Slots = ReturnType<typeof panel>;
type MarkCard = ReturnType<typeof marksOf>[number];

/** A mark beside the name: still, waiting to leave or leaving, and whether its space is closing. */
interface Drawn {
  card: MarkCard;
  start: number | null;
  closing: boolean;
}

/** A player's score, cards, counters and marks, on the TV or in the admin's list. */
export function PlayerPanel(props: PlayerPanelProps) {
  const {
    player,
    layout,
    role,
    maxWrongLetters,
    turnTimer,
    slide,
    now,
    streak,
    note,
    answering = false,
    guessing = false,
    dense = false,
    place = 0,
    onCardClick,
    plated = false,
    swap,
    copy = false,
  } = props;
  const admin = layout === "admin";
  const current = role === "current";
  // Going away passes the turn: the wood stays until the plate leaves.
  const away = !!player.away && !current;
  const out = player.out || away;
  const marks = useDrawnMarks(player);
  const s = panel({
    layout,
    current,
    out,
    away,
    answering: admin && answering,
    guessing: admin && guessing,
    dense,
    many: marks.filter((m) => !m.closing).length > 2,
    plated,
  });
  const own = !admin && current && !plated;
  const { letters, guesses } = counters(player, maxWrongLetters, s);
  const left = away ? (
    <div className={s.away()}>
      <AwayIcon className={s.awayIcon()} />
      {/* The admin's row says it by the name. */}
      {!admin && t("sit-out-look.away")}
    </div>
  ) : (
    <div className={s.counters()}>
      {letters}
      {guesses}
    </div>
  );
  const gain = current && player.roundPoints > 0 && (
    <div
      role="img"
      aria-label={t("ui-player-panel.roundPoints", { n: player.roundPoints })}
      className={s.gain()}
    >
      +{player.roundPoints}
    </div>
  );

  const { root, copying } = useSwap(swap);

  // As the countdown's disc shows them
  const seconds =
    !admin && current && turnTimer && now !== undefined
      ? Math.ceil(timeLeft(turnTimer, now) / 1000)
      : Infinity;

  return (
    <div
      ref={root}
      className={s.root()}
      // The copy takes the box its panel has now, above the plate (z-1) like the content.
      style={
        copy
          ? { position: "absolute", inset: 0, width: "auto", zIndex: 2 }
          : undefined
      }
      data-copy={copy || undefined}
      aria-hidden={copy || undefined}
      inert={copy || undefined}
      data-hurry={hurryOf(seconds)}
      data-last={seconds <= LAST_SECONDS || undefined}
    >
      <div className={s.header()}>
        <div className={s.title()}>
          <Marks marks={marks} s={s} />
          {admin ? (
            <div data-cut className={s.who()}>
              <div title={player.name} className={s.name()}>
                {player.name}
              </div>
              <div className={s.label()}>
                {note ?? label(role, player, away, answering)}
              </div>
            </div>
          ) : (
            <div className={s.name()}>{player.name}</div>
          )}
        </div>
        <div className={s.points()}>
          {admin && gain}
          <div className={s.score()}>{player.score}</div>
          {!admin && gain}
        </div>
      </div>
      <div aria-hidden="true" className={s.line()} />
      {admin ? (
        // The admin row always shows the hand, the current player's too.
        <div className={s.body()}>
          <Hand
            player={player}
            out={out}
            s={s}
            size="row"
            onCardClick={onCardClick}
          />
          {streak}
          {left}
        </div>
      ) : current ? (
        // The current player's hand is in the stage footer (tv-round).
        <div className={s.body()}>
          <div>{letters}</div>
          {streak}
          <div className="justify-self-end">{guesses}</div>
        </div>
      ) : (
        <div className={s.body()}>
          <Hand
            player={player}
            out={out}
            s={s}
            size="mini"
            place={place}
            onCardClick={onCardClick}
          />
          <div className="flex min-w-0 flex-1">{left}</div>
        </div>
      )}
      {own && turnTimer && now !== undefined && (
        <div className="absolute inset-x-0 bottom-0">
          <TurnTimer timer={turnTimer} now={now} slide={slide} />
        </div>
      )}
      {own && (
        // Last, since `panelScore` finds the score by position.
        <div aria-hidden="true" className={s.light()}>
          <div ref={inStep} className={s.beam()} />
        </div>
      )}
      {copying && swap && (
        <PlayerPanel
          {...props}
          role={swap.was}
          swap={undefined}
          copy
          onCardClick={undefined}
        />
      )}
      {!admin && plated && !copy && (
        <div aria-hidden="true" data-stone className={s.stone()} />
      )}
    </div>
  );
}

/**
 * The panel's look changing as the plate sets off: a copy of the old look
 * fades out over the new one, which fades in, until the plate lands. The new
 * player's content falls with the plate instead. On the document's timeline.
 */
function useSwap(swap: PlayerPanelProps["swap"]) {
  const root = useRef<HTMLDivElement>(null);
  const [tick, setTick] = useState(0);
  const slide = swap?.slide;
  const was = swap?.was;
  const lands = slide ? landsAt(slide) : null;
  const copying = lands !== null && timelineNow() < lands;
  useEffect(() => {
    if (!copying) return;
    const timer = setTimeout(
      () => setTick((t) => t + 1),
      lands - timelineNow() + 1,
    );
    return () => clearTimeout(timer);
    // Again after each tick: a timer can fire a little early.
  }, [copying, lands, tick]);
  useLayoutEffect(() => {
    const el = root.current;
    if (!slide || !el || !copying) return;
    const ms = (s: number) => s * 1000;
    const fall = slide.from === null;
    const old = was === "current";
    const copy = el.querySelector(":scope > [data-copy]");
    const parts = el.querySelectorAll(
      ":scope > :not([data-stone], [data-copy])",
    );
    const made = [
      copy?.animate(
        { opacity: [1, 0] },
        {
          delay: ms(fall ? SLIDE.fallSwap : old ? 0 : SLIDE.at),
          duration: ms(SLIDE.out),
          fill: "both",
        },
      ),
      ...[...parts].map((part) =>
        fall
          ? part.animate(
              { translate: [`0 ${-SLIDE.fallFrom}px`, "0 0"] },
              { duration: ms(SLIDE.fall), easing: ease.inn, fill: "backwards" },
            )
          : part.animate(
              { opacity: [0, 1] },
              {
                delay: ms((old ? 0 : SLIDE.at) + SLIDE.out / 2),
                duration: ms(SLIDE.in),
                fill: "backwards",
              },
            ),
      ),
    ].filter((a): a is Animation => !!a);
    onSlideTime(made, slide.start);
    return () => made.forEach((a) => a.cancel());
  }, [slide, was, copying]);
  return { root, copying };
}

/** The wooden plate under the current player's content while it slides: wood, light and bar. */
export function PlayerPlate({
  turnTimer,
  now,
  slide,
}: Pick<PlayerPanelProps, "turnTimer" | "now" | "slide">) {
  const s = panel({ layout: "tv", current: true });
  return (
    <div className={s.plate()}>
      {turnTimer && now !== undefined && (
        <div className="absolute inset-x-0 bottom-0">
          <TurnTimer timer={turnTimer} now={now} slide={slide} />
        </div>
      )}
      <div aria-hidden="true" className={s.light()}>
        <div ref={inStep} className={s.beam()} />
      </div>
    </div>
  );
}

/** A panel's width in the row, at zoom 1. */
const WIDE = 440;
const NARROW = 320;

/**
 * The TV's row of panels, shrunk to fit the 1720 px between the stage's margins:
 * five panels (one current) fill it exactly, as in tv-round. While `slide`
 * moves the plate, each child's width goes from its old one to its new one,
 * and `plate`, drawn after them, goes to the new player's place and dips
 * there with their content. `ids` are the children's players, in order.
 */
export function PlayerRow({
  children,
  ids = [],
  slide = null,
  plate,
}: {
  children: ReactNode;
  ids?: PlayerId[];
  slide?: TurnSlide | null;
  plate?: ReactNode;
}) {
  const count = Children.count(children);
  const zoom = Math.min(1, 1720 / (WIDE + NARROW * (count - 1)));
  const on = slide && moves(slide) ? slide : null;
  const row = useRef<HTMLDivElement>(null);
  const plateRef = useRef<HTMLDivElement>(null);
  // Where a slide left things, for the next one that sets off before it lands.
  const left = useRef<{ widths: Map<PlayerId, string>; x: number } | null>(
    null,
  );
  const to = on ? ids.indexOf(on.to) : -1;
  const key = ids.join(" ");
  useLayoutEffect(() => {
    const el = row.current;
    if (!on || !el || to < 0) return;
    const ids = key.split(" ");
    const kids = [...el.children].slice(0, ids.length) as HTMLElement[];
    const from = on.from === null ? -1 : ids.indexOf(on.from);
    const was = on.chained ? left.current : null;
    const duration = travelOf(on) * 1000;
    const timing = { duration, easing: ease.io, fill: "backwards" } as const;
    const made: Animation[] = kids.map((kid, i) =>
      kid.animate(
        {
          width: [
            was?.widths.get(ids[i]!) ?? `${i === from ? WIDE : NARROW}px`,
            `${i === to ? WIDE : NARROW}px`,
          ],
        },
        timing,
      ),
    );
    const x = NARROW * to;
    const plated = plateRef.current;
    if (plated)
      made.push(
        on.from === null
          ? plated.animate(
              { translate: [`0 ${-SLIDE.fallFrom}px`, "0 0"] },
              { ...timing, easing: ease.inn },
            )
          : plated.animate(
              {
                translate: [
                  `${(was?.x ?? NARROW * Math.max(0, from)) - x}px 0`,
                  "0 0",
                ],
              },
              timing,
            ),
        plated.animate(dip, {
          delay: duration,
          duration: (SLIDE.hit.down + SLIDE.hit.back) * 1000,
        }),
      );
    // The new player's content dips with it.
    if (plated)
      for (const part of kids[to]?.querySelectorAll(
        ":scope > :not([data-stone], [data-copy])",
      ) ?? [])
        made.push(
          part.animate(dip, {
            delay: duration,
            duration: (SLIDE.hit.down + SLIDE.hit.back) * 1000,
          }),
        );
    onSlideTime(made, on.start);
    return () => {
      left.current = {
        widths: new Map(
          kids.map((kid, i) => [ids[i]!, getComputedStyle(kid).width]),
        ),
        // Its `translate` now, as "Xpx Ypx", or "none".
        x:
          x +
          (parseFloat(plated ? getComputedStyle(plated).translate : "") || 0),
      };
      made.forEach((a) => a.cancel());
    };
  }, [on, to, key]);
  return (
    <div
      ref={row}
      data-part="players"
      className={`flex items-start ${on ? "relative isolate" : ""}`}
      style={{ zoom }}
    >
      {children}
      {on && plate && (
        <div
          ref={plateRef}
          data-part="plate"
          className="absolute top-0 z-1"
          style={{ left: NARROW * to }}
        >
          {plate}
        </div>
      )}
    </div>
  );
}

/** In the timer's warning, the panel shakes once a second: each new number swaps the animation. */
function hurryOf(seconds: number) {
  if (seconds > config.timerWarningSeconds) return undefined;
  if (seconds === 0) return "over";
  return seconds % 2 ? "odd" : "even";
}

function label(
  role: PlayerPanelProps["role"],
  player: PublicPlayer,
  away: boolean,
  answering: boolean,
) {
  if (answering) return t("ui-player-panel.answering");
  if (role === "current") return t("ui-player-panel.current");
  if (away) return t("sit-out-look.away");
  if (role === "next") return t("ui-player-panel.next");
  return player.out ? t("ui-player-panel.out") : null;
}

/**
 * The flagged marks and the leaving ones, in `marksOf`'s order. A leaving
 * entry wins over the flag: once its exit is done the mark is gone, even if
 * the view still has it. Draws again when a space starts closing or is gone.
 */
function useDrawnMarks(player: PlayerPanelProps["player"]): Drawn[] {
  const [tick, setTick] = useState(0);
  const leaving = player.leaving ?? [];
  const now = timelineNow();
  const flagged = marksOf(player);
  const drawn = marksOf({
    ...player,
    cursed: true,
    blocked: true,
    tolled: true,
    pressured: true,
  }).flatMap((card): Drawn[] => {
    const entry = leaving.find((m) => m.card === card);
    if (!entry)
      return flagged.includes(card)
        ? [{ card, start: null, closing: false }]
        : [];
    const { start } = entry;
    if (start === null) return [{ card, start, closing: false }];
    if (now >= start + MARK_GONE_AT * 1000) return [];
    return [{ card, start, closing: now >= start + MARK_CLOSES_AT * 1000 }];
  });
  const next = leaving
    .flatMap((m) =>
      m.start === null
        ? []
        : [m.start + MARK_CLOSES_AT * 1000, m.start + MARK_GONE_AT * 1000],
    )
    .filter((at) => at > now)
    .sort((a, b) => a - b)[0];
  useEffect(() => {
    if (next === undefined) return;
    const timer = setTimeout(
      () => setTick((t) => t + 1),
      next - timelineNow() + 1,
    );
    return () => clearTimeout(timer);
  }, [next, tick]);
  return drawn;
}

function Marks({ marks, s }: { marks: Drawn[]; s: Slots }) {
  if (marks.length === 0) return null;
  const last = marks.findLast((m) => !m.closing);
  // Only while a space closes, so the marks that stay grow with it.
  const glide = marks.some((m) => m.closing)
    ? {
        transition: ["width", "height", "margin"]
          .map((p) => `${p} ${MARK_EXIT.close}s ${ease.io}`)
          .join(", "),
      }
    : undefined;
  return (
    <div className={s.marks()}>
      {marks.map((mark) => (
        <MarkSlot
          key={mark.card}
          mark={mark}
          className={mark === last ? s.toName() : s.mark()}
          artClass={s[mark.card]()}
          glide={glide}
        />
      ))}
    </div>
  );
}

/**
 * One mark and the gap after it. A leaving one swells, shrinks away, then its
 * space closes, on the document's timeline from `start`, so a panel drawn
 * mid-exit picks it up where it is.
 */
function MarkSlot({
  mark: { card, start },
  className,
  artClass,
  glide,
}: {
  mark: Drawn;
  className: string;
  artClass: string;
  glide?: { transition: string };
}) {
  const slot = useRef<HTMLSpanElement>(null);
  const size = useRef<{ start: number; width: string; margin: string }>(null);
  // Again when its size changes (the panel stops being current), until its space starts closing.
  useLayoutEffect(() => {
    const el = slot.current;
    const art = el?.firstElementChild;
    if (start === null || !el || !art) return;
    const { swell, swellTo, shrink, shrinkTo, close } = MARK_EXIT;
    const icon = art.animate(
      [
        { transform: "scale(1)", opacity: 1, easing: ease.out },
        {
          transform: `scale(${swellTo})`,
          opacity: 1,
          offset: swell / (swell + shrink),
          easing: ease.inn,
        },
        { transform: `scale(${shrinkTo})`, opacity: 0 },
      ],
      { duration: (swell + shrink) * 1000, fill: "both" },
    );
    // Its size and gap now, in its own px: the row's zoom doesn't count.
    if (
      size.current?.start !== start ||
      timelineNow() < start + MARK_CLOSES_AT * 1000
    ) {
      const { width, marginInlineEnd } = getComputedStyle(el);
      size.current = { start, width, margin: marginInlineEnd };
    }
    const { width, margin } = size.current;
    const space = el.animate(
      [
        { width, marginInlineEnd: margin },
        { width: "0px", marginInlineEnd: "0px" },
      ],
      {
        delay: MARK_CLOSES_AT * 1000,
        duration: close * 1000,
        easing: ease.io,
        fill: "forwards",
      },
    );
    icon.startTime = start;
    space.startTime = start;
    return () => {
      icon.cancel();
      space.cancel();
    };
  }, [start, className, artClass]);
  const leaving = start !== null;
  return (
    <span
      ref={slot}
      role={leaving ? undefined : "img"}
      aria-label={leaving ? undefined : t(`i18n-cards.${card}.name`)}
      aria-hidden={leaving || undefined}
      data-leaving={leaving ? card : undefined}
      // A leaving mark is above its neighbours while it swells.
      className={leaving ? `${className} z-1` : className}
      style={glide}
    >
      {/* The art's size glides with the slot's gap. */}
      <CardArt card={card} className={`${artClass} [transition:inherit]`} />
    </span>
  );
}

function Hand({
  player,
  out,
  s,
  size,
  place = 0,
  onCardClick,
}: {
  player: PublicPlayer;
  /** Out of the round, or away. */
  out: boolean;
  s: Slots;
  size: "mini" | "row";
  place?: number;
  onCardClick?: (index: number) => void;
}) {
  return (
    // AnimationQueue finds it to hide cards whose reveal is still to come.
    <div data-hand={player.id} className={s.well()}>
      {[0, 1, 2].map((i) => {
        const card = player.hand[i];
        return card ? (
          <Card
            key={i}
            card={card}
            size={size}
            disabled={out}
            idle={size === "mini" && !out ? "mini" : undefined}
            idleAt={i * MINI_APART + place * PLAYERS_APART}
            onClick={onCardClick && (() => onCardClick(i))}
          />
        ) : (
          <div key={i} aria-hidden="true" className={s.empty()} />
        );
      })}
    </div>
  );
}

function counters(
  player: PublicPlayer,
  maxWrongLetters: number | null,
  s: Slots,
) {
  return {
    letters: maxWrongLetters !== null && (
      <Counter
        kind="wrongLetters"
        used={player.wrongLetters}
        max={maxWrongLetters}
        s={s}
      >
        <div className={s.letterBox()}>
          <LetterIcon className={s.letterIcon()} />
        </div>
      </Counter>
    ),
    guesses: (
      <Counter
        kind="guesses"
        used={player.wrongGuesses}
        max={player.maxWrongGuesses}
        s={s}
      >
        <GuessIcon className={s.guessIcon()} />
      </Counter>
    ),
  };
}

/** Shows what is left, never below 0. */
function Counter({
  kind,
  used,
  max,
  s,
  children,
}: {
  kind: "wrongLetters" | "guesses";
  used: number;
  max: number;
  s: Slots;
  children: ReactNode;
}) {
  const left = Math.max(0, max - used);
  return (
    <div
      role="img"
      aria-label={t(`ui-player-panel.${kind}`, { left, max })}
      className={s.counter()}
    >
      {children}
      <span className={s.count()}>{left}</span>
    </div>
  );
}
