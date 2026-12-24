import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { TargetPicker } from "../components/TargetPicker/TargetPicker";
import {
  isRevealing,
  revealTimes,
  type RevealTime,
} from "../engine/defenseReveal";
import type { PlayerId, PublicView } from "../engine/types";
import { t } from "../i18n";
import type { AnimationProps } from ".";
import {
  ARRIVE,
  CAPTION,
  CAPTION_AT,
  easing,
  EDGE,
  FLASH,
  FLASH_AT,
  FLASH_OUT,
  FLY,
  FLY_AT,
  FLY_STEP,
  GLOW,
  GLOW_OUT,
  GLOW_OUT_AT,
  LEAVE,
  LEAVE_AT,
  LEAVE_STEP,
  NAME,
  NAME_AT,
  OPEN,
  OPEN_CAPTION_AT,
  PICKED,
  ROW_OUT_AT,
  SHRINK,
  SUSPENSE,
  SWELL,
  tremble,
  TURN,
} from "./anim-defense-reveal.timing";
import { boardParts } from "./attack-board";
import {
  centre,
  home,
  JUMP,
  partsRoot,
  reducedMotion,
  timeline,
  toLayer,
} from "./motion";

const { out, io, inn, back } = easing;

/** Seconds from now to `at`: under 0 for a move that should already run, which then skips ahead. */
const until = (at: number) => (at - Date.now()) / 1000;

const part = (root: HTMLElement, name: string) =>
  root.querySelector<HTMLElement>(`[data-part="${name}"]`);

/**
 * The target's face-down defenses come out of their tray, shake harder and
 * harder with light behind them, and snap over with a flash. It moves the
 * countdown's own cards, which `useDefenseReveal` turns, so a hidden card is
 * nowhere in the page. Every time counts back from the end of the wait, so a
 * late start skips ahead. After a redirect, whose scene left the cards in
 * their places, it starts at the shake.
 */
export default function DefenseRevealAnimation({
  view,
  before,
  onDone,
}: AnimationProps) {
  const marker = useRef<HTMLSpanElement>(null);
  const [scene] = useState(() => {
    const { phase, countdown } = view;
    const end = countdown?.heldUntil;
    const times = revealTimes(phase, countdown);
    if (phase.kind !== "reaction" || end === undefined || !times[0])
      return null;
    return {
      target: phase.attack.target,
      times,
      end,
      shakeAt: times[0].turnsAt - SUSPENSE * 1000,
      picker: pickerOf(before, view),
    };
  });
  const [region, setRegion] = useState<HTMLElement | null>(null);

  // Measured, then drawn on the countdown before the first paint.
  useLayoutEffect(() => {
    const found = partsRoot(marker.current)?.querySelector<HTMLElement>(
      `[role="region"][aria-label="${t("ui-attack-countdown.region")}"]`,
    );
    if (!scene || !found || reducedMotion() || Date.now() >= scene.end)
      onDone();
    else setRegion(found);
  }, [scene, onDone]);

  const open = !view.countdown || !isRevealing(view.countdown);
  const hand = view.players.find((p) => p.id === scene?.target)?.hand ?? [];
  const cardAt = (index: number) =>
    region?.querySelector<HTMLElement>(
      `[data-part="defense-card"][data-index="${index}"]`,
    );

  return (
    <>
      <span ref={marker} hidden />
      {scene && region && (
        <>
          {scene.picker && !open && (
            <ListCloses
              region={region}
              target={scene.target}
              picker={scene.picker}
              at={scene.shakeAt - ARRIVE * 1000}
            />
          )}
          {scene.times.map((time) => {
            const tilt = cardAt(time.index);
            return (
              tilt && (
                <CardTurns
                  key={time.index}
                  region={region}
                  tilt={tilt}
                  time={time}
                  shakeAt={scene.shakeAt}
                  shown={!hand[time.index]?.faceDown}
                />
              )
            );
          })}
          {open && <CountdownOpens region={region} onDone={onDone} />}
        </>
      )}
    </>
  );
}

interface Picker {
  view: PublicView;
  card: Parameters<typeof TargetPicker>[0]["card"];
  chooser: PlayerId;
  /** A Deflect's pick: another board, which the countdown mirrors. */
  redirect: boolean;
}

/** The target list this attack was picked on; none after a redirect in the same action. */
function pickerOf(
  before: PublicView | null | undefined,
  view: PublicView,
): Picker | null {
  if (!before || view.events.some((e) => e.kind === "attackRedirected"))
    return null;
  const { phase } = before;
  if (phase.kind === "choosingTarget")
    return {
      view: before,
      card: phase.play.card,
      chooser: phase.play.player,
      redirect: false,
    };
  if (phase.kind === "choosingRedirectTarget")
    return {
      view: before,
      card: "deflect",
      chooser: phase.attack.target,
      redirect: true,
    };
  return null;
}

/** A copy of the target list closes, and the target's defenses fly from their tray. */
function ListCloses({
  region,
  target,
  picker,
  at,
}: {
  region: HTMLElement;
  target: PlayerId;
  picker: Picker;
  /** When the target was picked, in ms. */
  at: number;
}) {
  const copy = useRef<HTMLDivElement>(null);
  const { view, card, chooser, redirect } = picker;
  // As the screen drew it: only the host's has rows to click.
  const targets =
    "targets" in view ? (view.targets as PlayerId[] | undefined) : undefined;

  useLayoutEffect(() => {
    const pickerCard = copy.current && part(copy.current, "picker-card");
    if (!pickerCard) return;
    const { play, stop } = timeline();
    const start = until(at);
    const board = boardParts(pickerCard);
    const from = (el: Element | null | undefined, x: number, d: number) =>
      play(
        el,
        [{ opacity: 0, translate: `${x}px 0px` }, {}],
        start + NAME_AT,
        d,
        out,
      );

    // The countdown's own board is under it: only the list is drawn, and what
    // the countdown has elsewhere.
    const leaves = redirect
      ? [board.headline, pickerCard, board.caption, board.who]
      : [board.who];
    board.board.style.background = "none";
    for (const el of [...board.board.children]) {
      const list = el.contains(board.rows[0] ?? null);
      if (!list && !leaves.includes(el))
        (el as HTMLElement).style.visibility = "hidden";
    }
    for (const el of leaves)
      play(el, [{}, { opacity: 0 }], start + LEAVE_AT, LEAVE, inn);

    const listed = view.players.filter((p) => p.id !== chooser);
    board.rows.forEach((row, i) => {
      if (listed[i]?.id !== target) {
        play(
          row,
          [{}, { opacity: 0, translate: "120px 0px" }],
          start + LEAVE_AT + LEAVE_STEP * i,
          LEAVE,
          inn,
        );
        return;
      }
      play(
        row,
        [
          { scale: "1", filter: "none" },
          { scale: "1.03", filter: "brightness(1.5)" },
        ],
        start,
        PICKED,
        out,
      );
      play(row, [{}, { opacity: 0 }], start + ROW_OUT_AT, LEAVE, inn);

      // The defenses, above the list.
      const well = row.lastElementChild?.firstElementChild;
      const cards = [
        ...region.querySelectorAll<HTMLElement>('[data-part="defense-card"]'),
      ];
      const area = cards[0]?.parentElement?.parentElement;
      play(area, [{ zIndex: "3" }, { zIndex: "3" }], 0, JUMP);
      cards.forEach((tilt, n) => {
        const mini = well?.children[Number(tilt.dataset.index)];
        const leavesAt = start + FLY_AT + FLY_STEP * n;
        if (mini) {
          const to = home(tilt, region);
          const box = toLayer(mini, region);
          const [a, b] = [centre(box), centre(to)];
          play(
            tilt,
            [
              {
                translate: `${a.x - b.x}px ${a.y - b.y}px`,
                scale: String(box.w / to.w),
              },
              { translate: "0px 0px", scale: "1" },
            ],
            leavesAt,
            FLY,
            io,
          );
          play(mini, [{}, { opacity: 0 }], leavesAt, JUMP);
        }
        play(tilt, [{ opacity: 0 }, {}], leavesAt, JUMP);
        // Only a card already open has one now.
        play(
          tilt.nextElementSibling,
          [{ opacity: 0, translate: "0px 20px" }, {}],
          leavesAt + OPEN_CAPTION_AT,
          CAPTION,
          out,
        );
      });
    });

    const attack = part(region, "attack-card")?.parentElement;
    if (redirect) {
      from(attack, 90, NAME);
      from(part(region, "attack-headline"), 90, NAME);
    } else if (attack) {
      const dx =
        toLayer(pickerCard, region).x -
        toLayer(attack.firstElementChild!, region).x;
      play(
        attack,
        [{ translate: `${dx}px 0px` }, { translate: "0px 0px" }],
        start + FLY_AT,
        FLY,
        io,
      );
    }
    from(part(region, "defense-headline"), redirect ? -90 : 90, NAME);
    return stop;
  }, [region, target, view, chooser, redirect, at]);

  return createPortal(
    <div
      ref={copy}
      aria-hidden="true"
      inert
      className="pointer-events-none absolute inset-0"
    >
      <TargetPicker
        card={card}
        chooser={chooser}
        redirect={redirect}
        players={view.players}
        nextPlayer={view.nextPlayer}
        pickable={targets}
        onPick={targets && (() => {})}
      />
    </div>,
    region,
  );
}

/** One face-down defense: the shake, the light behind it and the turn. */
function CardTurns({
  region,
  tilt,
  time,
  shakeAt,
  shown,
}: {
  region: HTMLElement;
  tilt: HTMLElement;
  time: RevealTime;
  shakeAt: number;
  /** The countdown draws its face now. */
  shown: boolean;
}) {
  const glow = useRef<HTMLSpanElement>(null);
  const flash = useRef<HTMLSpanElement>(null);
  // Before the first move
  const [rest] = useState(() => home(tilt, region));
  // The card is zoomed, and a zoom also scales what moves it.
  const zoom = tilt.offsetWidth / 186;
  const { turnsAt } = time;

  useLayoutEffect(() => {
    const { play, stop } = timeline("forwards");
    const shake = until(shakeAt);
    const turn = until(turnsAt);
    const length = turn - shake;

    play(tilt, [{ scale: "1.07" }], shake, length, inn);
    play(tilt, [{ scale: "1.17" }], turn, SWELL, out);
    play(tilt, [{ scale: "1" }], turn + SWELL, SHRINK, io);

    play(glow.current, [{ opacity: 0.85 }], shake, length, inn);
    play(glow.current, [{ opacity: 1, scale: "1.3" }], turn, GLOW, out);
    play(
      glow.current,
      [{ opacity: 0, scale: "1.6" }],
      turn + GLOW_OUT_AT,
      GLOW_OUT,
      out,
    );
    play(flash.current, [{ opacity: 0.85 }], turn + FLASH_AT, FLASH, out);
    play(
      flash.current,
      [{ opacity: 0 }],
      turn + FLASH_AT + FLASH,
      FLASH_OUT,
      out,
    );

    const card = tilt.firstElementChild;
    play(
      card,
      tremble(length).map(({ x, y, r }) => ({
        translate: `${x / zoom}px ${y / zoom}px`,
        rotate: `${r}deg`,
      })),
      shake,
      length,
    );
    play(card, [{ translate: "0px 0px", rotate: "0deg" }], turn, EDGE);
    // The back waits there for its face, not quite edge-on, or it would vanish.
    for (const el of [card, flash.current])
      play(el, [turned(0, zoom), turned(82, zoom)], turn, EDGE);
    return stop;
  }, [tilt, zoom, shakeAt, turnsAt]);

  // The same turn seen from the face, which shows once it is edge-on.
  useLayoutEffect(() => {
    if (!shown) return;
    const { play, stop } = timeline();
    const turn = until(turnsAt);
    for (const el of [tilt.firstElementChild, flash.current])
      play(el, [turned(-180, zoom), turned(0, zoom)], turn, TURN, out);
    play(
      tilt.nextElementSibling,
      [{ opacity: 0, translate: "0px 20px" }, {}],
      turn + CAPTION_AT,
      CAPTION,
      out,
    );
    return stop;
  }, [tilt, zoom, turnsAt, shown]);

  return (
    <>
      {/* On the board, behind everything but the halves: it reaches the names and the band. */}
      {createPortal(
        <span
          className="pointer-events-none absolute"
          style={{ left: rest.x, top: rest.y, width: rest.w, height: rest.h }}
        >
          <span
            ref={glow}
            data-part="defense-glow"
            className="absolute -inset-[38%] bg-radial-[closest-side_in_srgb] from-gold-205/95 via-gold-355/45 via-55% to-transparent opacity-0"
          />
        </span>,
        part(region, "defense-light") ?? region,
      )}
      {createPortal(
        <span
          ref={flash}
          aria-hidden="true"
          data-part="defense-flash"
          style={{ zoom }}
          className="pointer-events-none absolute inset-0 rounded-[22px] bg-cream-80 opacity-0"
        />,
        tilt,
      )}
    </>
  );
}

const turned = (degrees: number, zoom: number): Keyframe => ({
  transform: `perspective(${1500 / zoom}px) rotateY(${degrees}deg)`,
});

/** The wait is over: the ring and "vai se defender?" come in. */
function CountdownOpens({
  region,
  onDone,
}: {
  region: HTMLElement;
  onDone: () => void;
}) {
  useLayoutEffect(() => {
    const { play, after, stop } = timeline();
    for (const name of ["ring", "ring-glow"])
      play(
        part(region, name),
        [{ opacity: 0, scale: "0.3" }, {}],
        0,
        OPEN,
        back,
      );
    const name = part(region, "defense-headline");
    const verb = name && part(name, "verb");
    // From its own edge of the board.
    const side = verb?.previousElementSibling ? -60 : 60;
    play(verb, [{ opacity: 0, translate: `${side}px 0px` }, {}], 0, OPEN, out);
    after(OPEN, onDone);
    return stop;
  }, [region, onDone]);
  return null;
}
