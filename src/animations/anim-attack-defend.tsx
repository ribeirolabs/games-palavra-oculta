import { useLayoutEffect, useRef, useState } from "react";

import { AttackCountdown } from "../components/AttackCountdown/AttackCountdown";
import { Card } from "../components/Card/Card";
import { timeLeft } from "../engine/timer";
import type {
  Attack,
  PublicGameEvent,
  PublicPlayer,
  PublicTimer,
  PublicView,
} from "../engine/types";
import { t } from "../i18n";
import type { AnimationProps } from ".";
import {
  CAPTURE_EXIT,
  CAPTURE_LENGTH,
  COUNTDOWN_LEFT_MS,
  COUNTDOWN_MS,
  DEFENDED_CLASH,
  DIRECT_HIT,
  DIRECT_LENGTH,
  HIT_CLASH,
  HIT_EXIT,
  HIT_LENGTH,
  HIT_PICK_LENGTH,
  LUNGE_AT,
  REDUCED_LENGTH,
  SHIELD_EXIT,
  SHIELD_LENGTH,
} from "./anim-attack-defend.timing";
import { boardParts, openPick } from "./attack-board";
import {
  ease,
  extraHeight,
  home,
  partsRoot,
  place,
  reducedMotion,
  shake,
  SHAKE,
  timeline,
  toLayer,
  type Box,
} from "./motion";

const { out, io, inn } = ease;

type Outcome = "shield" | "capture" | "hit" | "direct";

interface Scene {
  outcome: Outcome;
  attack: Attack;
  /** The target's name. */
  name: string;
  players: PublicPlayer[];
  countdown: PublicTimer;
  turnTimer: PublicTimer | null;
  tiles: (string | null)[];
  prizePosition: number | null;
  /**
   * Where a direct hit starts, as the reference's (x, y, s, r): where the
   * target list draws the card, or where `anim-attack-redirect` leaves it.
   */
  start: [number, number, number, number];
}

/** What the scene draws, in the state before the event. */
function sceneOf(
  event: PublicGameEvent,
  view: PublicView,
  before: PublicView | null,
): Scene | null {
  if (event.kind !== "attackHit" && event.kind !== "attackDefended")
    return null;
  const { attack } = event;
  const outcome: Outcome =
    event.kind === "attackDefended"
      ? event.defense === "capture"
        ? "capture"
        : "shield"
      : view.lastActionType === "letAttackThrough"
        ? "hit"
        : "direct";
  // The used defense was revealed by the countdown, so it goes back face up.
  const players =
    event.kind === "attackDefended"
      ? view.players.map((p) => {
          if (p.id !== attack.target) return p;
          // Back in the slot it was played from; missing: append
          const hand = [...p.hand];
          hand.splice(event.index ?? hand.length, 0, {
            faceDown: false,
            card: event.defense,
            roundsLeft: null,
          });
          return { ...p, hand };
        })
      : // A Card Steal may already have taken one of the defenses.
        (before ?? view).players;
  // The reference's 2.6 s, read as 3
  const left = outcome === "hit" ? 0 : COUNTDOWN_LEFT_MS;
  const turn = view.turnTimer;
  return {
    outcome,
    attack,
    name: view.players.find((p) => p.id === attack.target)?.name ?? "",
    players,
    countdown: {
      id: "anim",
      kind: "reaction",
      owner: attack.target,
      durationMs: COUNTDOWN_MS,
      endsAt: left,
      remainingMs: left,
    },
    // Paused, as during the countdown
    turnTimer: turn && {
      ...turn,
      endsAt: null,
      remainingMs: timeLeft(turn, Date.now()),
    },
    tiles: view.tiles,
    prizePosition: view.prizePosition,
    start: startOf(attack, view.lastActionType),
  };
}

function startOf(
  attack: Attack,
  lastAction: PublicView["lastActionType"],
): Scene["start"] {
  // Sent back in this same action, by a Reverse or a Deflect with nobody to
  // pick: the hit follows its animation, which leaves the card on the right.
  // After a pick the last action is `chooseRedirectTarget`.
  if (attack.chain.length > 0 && lastAction === "playDefense")
    return [1224, 176, 2, 4];
  return [348, 176, 2, -4];
}

const kebab = (key: string) =>
  key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/**
 * An attack played out: a Shield takes the hit, a Capture keeps the card, or
 * the attack knocks the defenses aside and lands in the target's panel. Scenes
 * "Não se defende", "Escudo" and "Captura" of the design's animations.
 */
export default function AttackDefendAnimation({
  event,
  view,
  before = null,
  onDone,
}: AnimationProps) {
  const root = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const wave = useRef<HTMLDivElement>(null);
  const lone = useRef<HTMLDivElement>(null);
  const [scene] = useState(() => sceneOf(event, view, before));

  useLayoutEffect(() => {
    const layer = root.current;
    if (!scene || !layer) {
      onDone();
      return;
    }
    const reduced = reducedMotion();
    if (reduced && scene.outcome === "direct") {
      onDone();
      return;
    }
    const { play, after, stop: stopDuel } = timeline("forwards");
    const pick = timeline();
    const stop = () => {
      stopDuel();
      pick.stop();
    };
    const { attack, outcome } = scene;
    const chain = attack.chain.length > 0;

    // Each element's last values, so a move starts where the one before ended.
    // Moves on one element are made in time order: the later one wins.
    const last = new Map<Element, Record<string, string | number>>();
    // With reduced motion every move lands at once and the last one stays.
    const move = (
      el: Element | null | undefined,
      at: number,
      duration: number,
      to: Keyframe,
      easing = io,
    ) => {
      if (!el) return;
      const was = last.get(el) ?? {};
      const style = getComputedStyle(el);
      const from = Object.fromEntries(
        Object.keys(to).map((k) => [
          k,
          was[k] ?? style.getPropertyValue(kebab(k)),
        ]),
      );
      last.set(el, { ...was, ...(to as Record<string, string | number>) });
      play(el, [from, to], reduced ? 0 : at, reduced ? 0 : duration, easing);
    };
    const set = (el: Element | null | undefined, at: number, to: Keyframe) =>
      move(el, at, 0, to);
    const quake = (at: number, a: number) => {
      if (!reduced) play(layer, shake(a), at, SHAKE);
    };

    // Boxes, all measured before the first move
    const homes = new Map<Element, Box>();
    const measure = (el: HTMLElement | null | undefined) => {
      if (!el) return null;
      homes.set(el, home(el, layer));
      return el;
    };
    // A copy in a chain is mirrored.
    const at = (el: Element | null, x: number, y: number, s: number, r = 0) => {
      const box = el && homes.get(el);
      return box
        ? place(box, chain ? 1920 - x - 186 * s : x, y, s, chain ? -r : r)
        : {};
    };

    // The target's name in the real players row, and the card's mark before it.
    // A hit lands on the mark, or on the name when the card leaves none.
    const parts = partsRoot(layer);
    const nameEl = parts
      ? [...parts.querySelectorAll("*")].find(
          (e) =>
            e.childElementCount === 0 &&
            e.textContent === scene.name &&
            !layer.contains(e) &&
            toLayer(e, layer).y < 300,
        )
      : undefined;
    const mark = nameEl?.parentElement?.querySelector(
      `[role="img"][aria-label="${t(`i18n-cards.${attack.card}.name`)}"]`,
    );
    const nameBox = nameEl && toLayer(nameEl, layer);
    const markBox = mark ? toLayer(mark, layer) : nameBox;
    const onto = (
      target: Box | undefined,
      el: Element | null,
      s: number,
    ): Keyframe => {
      const box = el && homes.get(el);
      return box && target
        ? place(
            box,
            target.x + target.w / 2 - 93 * s,
            target.y + target.h / 2 - 126 * s,
            s,
          )
        : {};
    };
    // A captured card already sits in the target's real hand: the last one in
    // their panel (name, title, header, panel).
    const kept =
      outcome === "capture"
        ? [
            ...(nameEl?.parentElement?.parentElement?.parentElement?.querySelectorAll(
              `[role="group"][aria-label="${t(`i18n-cards.${attack.card}.name`)}"]`,
            ) ?? []),
          ].at(-1)
        : null;
    // A real part waits hidden, then pops in from `from` times its size.
    const pop = (
      el: Element | null | undefined,
      when: number,
      from: number,
      duration: number,
    ) => {
      set(el, 0, { opacity: 0 });
      set(el, when, { scale: String(from) });
      move(el, when, duration, { scale: "1", opacity: 1 }, out);
    };

    if (outcome === "direct") {
      const card = measure(lone.current);
      const box = card && homes.get(card);
      if (box) set(card, 0, place(box, ...scene.start));
      move(card, 0, DIRECT_HIT, onto(markBox, card, 0.24));
      move(card, DIRECT_HIT, 0.12, { opacity: 0 });
      pop(mark, DIRECT_HIT, 1.9, 0.28);
      after(DIRECT_LENGTH, onDone);
      return stop;
    }

    // ---------- parts of the duel copy
    const region = layer.querySelector<HTMLElement>('[role="region"]');
    if (!region) {
      onDone();
      return;
    }
    // Covered by the halves and the band until they open onto the real stage
    region.style.background = "none";
    const [backdrop, glow] = [...region.children] as HTMLElement[];
    const [attackHalf, defenseHalf, diagonal] = [...(backdrop?.children ?? [])];
    const ring = region.querySelector('[role="timer"]')?.parentElement;
    const group = (label: string) =>
      region.querySelector<HTMLElement>(
        `[role="group"][aria-label="${label}"]`,
      );
    const wordGroup = group(t("ui-word.board"));
    let wordBox: Element | null | undefined = wordGroup;
    while (wordBox && wordBox.parentElement !== region)
      wordBox = wordBox.parentElement;

    // A card moves by its tilt wrapper, the zoomed card's parent.
    const atk = measure(
      group(t(`i18n-cards.${attack.card}.name`))?.parentElement,
    );
    const atkColumn = atk?.parentElement;
    const defenses = [
      ...region.querySelectorAll<HTMLElement>('[role="group"]'),
    ].flatMap((g) =>
      atk?.contains(g) || wordBox?.contains(g) || !g.parentElement
        ? []
        : [measure(g.parentElement)!],
    );
    const used =
      outcome === "hit"
        ? null
        : (defenses.find((el) =>
            el.querySelector(
              `[aria-label="${t(`i18n-cards.${outcome === "capture" ? "capture" : "shield"}.name`)}"]`,
            ),
          ) ?? null);
    const captions = [atk, ...defenses].map((el) => el?.nextElementSibling);
    const sender =
      scene.players.find(
        (p) => p.id === (attack.chain.at(-1)?.by ?? attack.from),
      )?.name ?? "";
    const headlines = [...region.querySelectorAll("span")].flatMap((span) =>
      span.childElementCount === 0 &&
      (span.textContent === sender || span.textContent === scene.name) &&
      span.parentElement
        ? [span.parentElement]
        : [],
    );
    const areas = new Set<Element | null | undefined>(
      [atk, ...defenses].map((el) => el?.parentElement?.parentElement),
    );
    const moving = outcome === "hit" ? [atk, ...defenses] : [atk, used];
    // Everything else fades on the way out
    const rest = [
      ...[...region.children].filter(
        (el) => el !== backdrop && el !== wordBox && !areas.has(el),
      ),
      ...defenses
        .filter((el) => !moving.includes(el))
        .map((el) => el.parentElement),
    ];
    // The band's word rises to the stage word's place, centered at (960, 499)
    // plus half the extra height of a taller stage,
    // and becomes the stage's word: that one waits hidden until the end.
    const stageWord = [
      ...(parts?.querySelectorAll(
        `[role="group"][aria-label="${t("ui-word.board")}"]`,
      ) ?? []),
    ].find((el) => !layer.contains(el));
    set(stageWord, 0, { opacity: 0 });
    const band = wordBox && toLayer(wordBox, layer);
    const rise: Keyframe = band
      ? {
          translate: `${960 - (band.x + band.w / 2)}px ${499 + extraHeight(layer) / 2 - (band.y + band.h / 2)}px`,
          scale: String(1 / 0.6),
          opacity: 1,
        }
      : {};

    // The halves: a and b are the attack's right edge and the defense's left edge, at the top.
    const duel = (when: number, d: number, a: number, b: number, e: string) => {
      move(
        attackHalf,
        when,
        d,
        {
          clipPath: `polygon(0px 0px, ${a}px 0px, ${a - 160}px 784px, 0px 784px)`,
        },
        e,
      );
      move(
        defenseHalf,
        when,
        d,
        {
          clipPath: `polygon(${b}px 0px, 1920px 0px, 1920px 784px, ${b - 160}px 784px)`,
        },
        e,
      );
      move(diagonal, when, d, { translate: `${a - 1040}px 0px` }, e);
    };
    const leave = (els: (Element | null | undefined)[], when: number) =>
      els.forEach((el) => move(el, when, 0.22, { opacity: 0 }, inn));
    const ringOut = (when: number) =>
      [ring, glow].forEach((el) =>
        move(el, when, 0.22, { scale: "0.5", opacity: 0 }, inn),
      );
    const headlinesOut = (when: number) =>
      headlines.forEach((el) => {
        // Out toward its own edge
        const dx = toLayer(el, layer).x < 960 ? -90 : 90;
        move(el, when, 0.22, { translate: `${dx}px 0px`, opacity: 0 }, inn);
      });
    const textIn = (when: number) => {
      set(text.current, when, {
        translate: `${chain ? -60 : 60}px 0px`,
        opacity: 0,
      });
      move(text.current, when, 0.4, { translate: "0px 0px", opacity: 1 }, out);
    };
    // Up to the clash
    const lunge = (x: number) => {
      move(atk, LUNGE_AT, 0.3, at(atk, 170, 176, 2.05, -11), out);
      move(atk, LUNGE_AT + 0.32, 0.16, at(atk, x, 176, 2, 3), inn);
      return DEFENDED_CLASH;
    };
    const guard = () => {
      ringOut(0);
      leave(captions, 0);
      move(used, 0.05, 0.35, at(used, 1010, 150, 2.15, 0), out);
    };
    const exit = (e: number) => {
      leave([text.current], e);
      duel(e, 0.55, -260, 2180, io);
      move(wordBox, e, 0.6, rise, io);
      rest.forEach((el) => move(el, e + 0.1, 0.4, { opacity: 0 }));
    };
    // Card Steal's pick opens under the duel: its own halves take over from the
    // copy's, the attack card goes to its place and the rest comes in.
    const toPick = (lead: HTMLElement, e: number) => {
      const board = boardParts(lead);
      const goal = home(lead, layer);
      const tilt = parseFloat(getComputedStyle(lead).rotate) || 0;
      leave([text.current], e);
      for (const el of [backdrop, wordBox, ...rest]) set(el, e, { opacity: 0 });
      const box = atk && homes.get(atk);
      if (box)
        move(atk, e, 0.5, place(box, goal.x, goal.y, goal.w / 186, tilt), io);
      openPick(pick.play, board, e);
      pick.play(lead, [{ opacity: 0 }, { opacity: 0 }], 0, HIT_PICK_LENGTH);
    };
    const lift = (e: number) =>
      move(used, e, 0.35, { ...at(used, 190, 60, 1.7, -3), opacity: 0 }, inn);

    let end: number;
    if (outcome === "shield") {
      guard();
      const h = lunge(664);
      move(used, h, 0.07, at(used, 1046, 150, 2.15, 3), out);
      move(used, h + 0.07, 0.35, at(used, 1010, 150, 2.15, 0), io);
      set(wave.current, h, { scale: "1", opacity: 0.9 });
      move(wave.current, h, 0.45, { scale: "1.35", opacity: 0 }, out);
      quake(h, 8);
      // The attack bounces off and falls
      move(atk, h, 0.5, at(atk, 330, 176, 2, -38), out);
      move(atkColumn, h, 0.18, { translate: "0px -56px" }, out);
      move(atkColumn, h + 0.18, 0.45, { translate: "0px 684px" }, inn);
      move(atk, h + 0.6, 0.05, { opacity: 0 });
      headlinesOut(h + 0.25);
      duel(h + 0.3, 0.55, -260, -260, io);
      move(used, h + 0.4, 0.5, at(used, 190, 136, 2, -3), io);
      textIn(h + 0.7);
      const e = SHIELD_EXIT;
      if (!reduced) {
        exit(e);
        lift(e);
      }
      end = SHIELD_LENGTH;
    } else if (outcome === "capture") {
      guard();
      const h = lunge(700);
      move(used, h - 0.08, 0.14, at(used, 900, 150, 2.15, -5), out);
      quake(h, 5);
      move(atk, h, 0.12, at(atk, 690, 176, 2, 8), out);
      // Pulled in
      move(atk, h + 0.25, 0.45, at(atk, 1010, 250, 1.3, 12), io);
      move(used, h + 0.25, 0.45, at(used, 960, 140, 2.15, 0), io);
      headlinesOut(h + 0.3);
      duel(h + 0.35, 0.55, -260, -260, io);
      // Taken
      move(used, h + 0.8, 0.5, at(used, 190, 136, 2, -3), io);
      move(atk, h + 0.8, 0.5, at(atk, 345, 420, 1.2, 8), io);
      textIn(h + 1.05);
      const e = CAPTURE_EXIT;
      if (!reduced) {
        exit(e);
        lift(e);
        move(atk, e + 0.1, 0.65, onto(nameBox, atk, 0.26), io);
        move(atk, e + 0.74, 0.08, { opacity: 0 });
        pop(kept, e + 0.72, 1.35, 0.25);
      }
      end = CAPTURE_LENGTH;
    } else {
      ringOut(0);
      leave(captions, 0);
      headlinesOut(0);
      move(atk, 0, 0.32, at(atk, 150, 176, 2.1, -12), out);
      move(atk, 0.34, 0.2, at(atk, 1000, 176, 2.1, 4), inn);
      const h = HIT_CLASH;
      duel(h - 0.09, 0.26, 1720, 1720, out);
      duel(h + 0.25, 0.4, 1600, 1600, io);
      // The defenses are knocked aside
      defenses.forEach((el, i) => {
        move(el, h - 0.02, 0.3, at(el, 1609 + 40 * i, 220, 1.25, 11), out);
        move(el, h + 0.3, 0.35, { rotate: `${chain ? -4 : 4}deg` }, io);
      });
      quake(h, 14);
      move(atk, h + 0.12, 0.5, at(atk, 190, 136, 2, -4), io);
      set(text.current, h + 0.42, { scale: "1.22", opacity: 0 });
      move(text.current, h + 0.42, 0.3, { scale: "1", opacity: 1 }, out);
      const e = HIT_EXIT;
      const lead = parts?.querySelector<HTMLElement>(
        '[data-part="picker-card"]',
      );
      if (!reduced) {
        if (lead) toPick(lead, e);
        else exit(e);
        // Into the target's panel: the defenses stay in the hand
        defenses.forEach((el) => {
          move(el, e, 0.45, onto(nameBox, el, 0.3), io);
          move(el, e + 0.4, 0.1, { opacity: 0 });
        });
        if (!lead) {
          move(atk, e + 0.05, 0.6, onto(markBox, atk, 0.24), io);
          move(atk, e + 0.6, 0.12, { opacity: 0 });
          pop(mark, e + 0.6, 1.9, 0.28);
        }
      }
      end = lead ? HIT_PICK_LENGTH : HIT_LENGTH;
    }

    after(reduced ? REDUCED_LENGTH : end, onDone);
    return stop;
  }, [scene, onDone]);

  if (!scene) return <div ref={root} className="absolute inset-0" />;
  const { attack, outcome } = scene;
  const chain = attack.chain.length > 0;
  // The shield's center at (1010, 150), scale 2.15
  const waveX = chain ? 1920 - 1210 : 1210;

  return (
    <div ref={root} className="absolute inset-0">
      {outcome === "direct" ? (
        <div ref={lone} className="absolute top-0 left-0">
          <Card
            card={{
              faceDown: false,
              card: attack.card,
              roundsLeft: attack.roundsLeft ?? null,
            }}
          />
        </div>
      ) : (
        <>
          <AttackCountdown
            attack={attack}
            players={scene.players}
            countdown={scene.countdown}
            turnTimer={scene.turnTimer}
            now={0}
            tiles={scene.tiles}
            prizePosition={scene.prizePosition}
          />
          <div
            ref={wave}
            className="absolute h-[504px] w-[372px] rounded-[44px] border-8 border-gold-260 opacity-0"
            style={{ left: waveX - 186, top: 421 - 252 }}
          />
          <div
            ref={text}
            className={`absolute inset-0 font-ui font-bold opacity-0 ${
              // In a chain the card sits on the right, so the text mirrors.
              chain
                ? "origin-[1220px_400px] text-right"
                : "origin-[700px_400px]"
            }`}
          >
            <div
              className={`absolute top-[200px] w-[1100px] truncate text-[170px] leading-[180px] text-white text-shadow-title ${
                chain ? "left-[150px]" : "left-[670px]"
              }`}
            >
              {scene.name}
            </div>
            <div
              className={`absolute top-[382px] w-[1100px] ${chain ? "left-[148px]" : "left-[672px]"} text-[112px] leading-[124px] whitespace-nowrap text-shadow-title ${
                outcome === "hit" ? "text-rust-115" : "text-gold-260"
              }`}
            >
              {t(
                outcome === "hit"
                  ? "anim-attack-defend.hit"
                  : outcome === "capture"
                    ? "anim-attack-defend.captured"
                    : "anim-attack-defend.shielded",
              )}
            </div>
            <div
              className={`absolute top-[526px] w-[1100px] text-[56px] leading-[63px] text-balance text-cream-95 ${
                chain ? "left-[144px]" : "left-[676px]"
              }`}
            >
              {outcome === "hit"
                ? // Card Steal's text would run over the diagonal
                  attack.card !== "card-steal" &&
                  t(`i18n-cards.${attack.card}.short`)
                : t(
                    outcome === "capture"
                      ? "anim-attack-defend.keeps"
                      : "anim-attack-defend.cancelled",
                  )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
