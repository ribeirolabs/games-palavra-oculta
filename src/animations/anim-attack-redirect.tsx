import { useLayoutEffect, useRef, useState } from "react";

import { AttackCountdown } from "../components/AttackCountdown/AttackCountdown";
import type { CardId } from "../engine/types";
import { t } from "../i18n";
import type { AnimationProps } from ".";
import {
  CLASH,
  COUNTDOWN_LEFT_MS,
  COUNTDOWN_MS,
  DEFLECT_FADE_AT,
  DEFLECT_LENGTH,
  FADE,
  FALL,
  FALL_AT,
  FALL_SHAKE_AT,
  FALLBACK_CLEAR_AT,
  FALLBACK_FADE_AT,
  FALLBACK_HIT_FADE_AT,
  FALLBACK_HIT_LENGTH,
  FALLBACK_LENGTH,
  REVERSE_FADE_AT,
  REVERSE_LENGTH,
} from "./anim-attack-redirect.timing";
import {
  ease,
  home,
  place,
  reducedMotion,
  shake,
  SHAKE,
  timeline,
  type Box,
} from "./motion";

const { out, io, inn } = ease;

/** The board split at `a`: the attack half, then the defense half, in backdrop px. */
const halves = (a: number) => [
  `polygon(0px 0px, ${a}px 0px, ${a - 160}px 784px, 0px 784px)`,
  `polygon(${a}px 0px, 1920px 0px, 1920px 784px, ${a - 160}px 784px)`,
];

/**
 * A Reverse or a Deflect: the duel board as it was, the defense steps in front
 * and the attack lunges. Reverse spins both cards round each other and swaps
 * the board; Deflect glances the attack off screen and puts the Deflect card
 * where the target list draws it. With nobody to pick, the board swaps as in
 * Reverse and the attack falls back in on the attacker, or the scene fades for
 * the hit to drop it. Scenes "Reverso" and "Desvio" of the design's
 * animations, from 7.3 s.
 */
export default function AttackRedirectAnimation({
  event,
  view,
  onDone,
}: AnimationProps) {
  const root = useRef<HTMLDivElement>(null);

  // The countdown before the defense, frozen at mount: the screen under it
  // already shows what comes next.
  const [copy] = useState(() => {
    if (event.kind !== "attackRedirected") return null;
    const { attack, defense } = event;
    const hit = view.events.find(
      (e) => e.kind === "attackHit" && e.id > event.id,
    );
    // The attack this one became; none while the target list is up
    const next =
      hit?.kind === "attackHit"
        ? hit.attack
        : view.phase.kind === "reaction"
          ? view.phase.attack
          : null;
    const link = next?.chain.at(-1);
    return {
      attack,
      defense,
      chain: attack.chain.length > 0,
      hitFollows: hit !== undefined,
      // A pick can never choose the attacker.
      fallback: link?.defense === "deflect" && link.to === attack.from,
      sender: attack.chain.at(-1)?.by ?? attack.from,
      props: {
        attack,
        // The countdown revealed the defense; other face-down cards stay masked.
        players: view.players.map((p) => {
          if (p.id !== attack.target) return p;
          // Back in the slot it was played from; missing: append
          const hand = [...p.hand];
          hand.splice(event.index ?? hand.length, 0, {
            faceDown: false,
            card: defense,
            roundsLeft: null,
          });
          return { ...p, hand };
        }),
        countdown: {
          id: "anim",
          kind: "reaction" as const,
          owner: attack.target,
          durationMs: COUNTDOWN_MS,
          endsAt: COUNTDOWN_LEFT_MS,
          remainingMs: COUNTDOWN_LEFT_MS,
        },
        turnTimer: view.turnTimer,
        now: 0,
        tiles: view.tiles,
        prizePosition: view.prizePosition,
      },
    };
  });

  useLayoutEffect(() => {
    const el = root.current;
    const region = el?.querySelector<HTMLElement>('[role="region"]');
    if (!copy || !el || !region || reducedMotion()) {
      onDone();
      return;
    }
    const { play, after, stop } = timeline("forwards");
    const { chain, fallback } = copy;
    const deflect = copy.defense === "deflect";
    const lands = fallback && !copy.hitFollows;

    // Parts of the copy, found by the names it renders
    const cards = (id: CardId) => [
      ...region.querySelectorAll<HTMLElement>(
        `[role="group"][aria-label="${t(`i18n-cards.${id}.name`)}"]`,
      ),
    ];
    // The tilt wrappers. The copy draws the attack side first, so in a chain
    // the used card of the same name in the attack's tilt comes before the
    // defense, which a player holds only one of.
    const attack = cards(copy.attack.card)[0]?.parentElement;
    const defense = cards(copy.defense).at(-1)?.parentElement;
    const nameOf = (id: string) =>
      copy.props.players.find((p) => p.id === id)?.name ?? id;
    const headline = (id: string) =>
      [...region.querySelectorAll("span")].find(
        (span) => span.textContent === nameOf(id),
      )?.parentElement;
    const backdrop = region.firstElementChild as HTMLElement | null;
    const [attackHalf, defenseHalf, diagonal] = backdrop?.children ?? [];
    const glow = backdrop?.nextElementSibling;
    const ring = region.querySelector('[role="timer"]')?.parentElement;

    // Each card's moves chain from its last pose, so they must be called in
    // time order per card: with "forwards", a later move only takes over
    // once it starts.
    const boxes = new Map<HTMLElement, Box>();
    const poses = new Map<HTMLElement, Keyframe>();
    for (const card of [attack, defense])
      if (card) boxes.set(card, home(card, el));
    // Up to the clash, a chained board is drawn mirrored.
    const mx = (x: number, s: number) => (chain ? 1920 - x - 186 * s : x);
    const mr = (r: number) => (chain ? -r : r);
    const move = (
      card: HTMLElement | null | undefined,
      [x, y, s, r]: [number, number, number, number],
      at: number,
      duration: number,
      easing = "linear",
    ) => {
      const box = card && boxes.get(card);
      if (!card || !box) return;
      const to = place(box, x, y, s, r);
      const from = poses.get(card) ?? {
        translate: "0px 0px",
        scale: "1",
        rotate: getComputedStyle(card).rotate,
      };
      play(card, [from, to], at, duration, easing);
      poses.set(card, to);
    };
    const mirrored = (
      x: number,
      y: number,
      s: number,
      r: number,
    ): [number, number, number, number] => [mx(x, s), y, s, mr(r)];
    const fadeOut = (part: Element | null | undefined, at: number) =>
      play(part, [{ opacity: 0 }], at, 0.22, inn);
    // Each name leaves toward its own edge.
    const nameOut = (id: string, at: number) => {
      const part = headline(id);
      const left = (part?.offsetLeft ?? 0) < 960;
      play(
        part,
        [{ opacity: 0, translate: `${left ? -90 : 90}px 0px` }],
        at,
        0.22,
        inn,
      );
    };

    // Guard and lunge
    play(ring, [{ opacity: 0, scale: "0.5" }], 0, 0.22, inn);
    fadeOut(glow, 0);
    fadeOut(attack?.nextElementSibling, 0);
    fadeOut(defense?.nextElementSibling, 0);
    move(defense, mirrored(1010, 150, 2.15, 0), 0.05, 0.35, out);
    if (deflect) move(defense, mirrored(1010, 150, 2.15, 16), 0.4, 0.2, out);
    move(attack, mirrored(170, 176, 2.05, -11), 0.3, 0.3, out);
    move(attack, mirrored(deflect ? 672 : 664, 176, 2, 3), 0.62, 0.16, inn);
    const h = CLASH;

    let end: number;
    let length: number;
    if (!deflect) {
      // The clash
      play(el, shake(5), h, SHAKE);
      move(attack, mirrored(690, 176, 2, 3), h, 0.1, out);
      // Both cards turn round each other; the attack comes out on the sender's side
      play(
        defense,
        [
          { transform: "perspective(1600px) rotateY(0deg)" },
          { transform: "perspective(1600px) rotateY(360deg)" },
        ],
        h + 0.08,
        0.6,
        io,
      );
      move(attack, [850, 120, 1.8, 0], h + 0.12, 0.3, inn);
      move(attack, [1224, 176, 2, 4], h + 0.42, 0.35, out);
      nameOut(copy.sender, h + 0.2);
      nameOut(copy.attack.target, h + 0.2);
      end = REVERSE_FADE_AT;
      length = REVERSE_LENGTH;
    } else {
      // The glance
      move(defense, mirrored(1040, 150, 2.15, 24), h, 0.08, out);
      move(defense, mirrored(1010, 150, 2.15, 10), h + 0.08, 0.35, io);
      const wave = el.querySelector("[data-wave]");
      play(
        wave,
        [
          { opacity: 0.9, scale: "1", rotate: `${mr(14)}deg` },
          { opacity: 0, scale: "1.35", rotate: `${mr(14)}deg` },
        ],
        h,
        0.45,
        out,
      );
      play(el, shake(7), h, SHAKE);
      move(attack, mirrored(800, -560, 2, -70), h, 0.42);
      nameOut(copy.sender, h + 0.15);
      nameOut(copy.attack.target, h + 0.15);
      // A chain's used card hangs below the attack, still on screen.
      if (fallback)
        fadeOut(chain ? attack?.children[1] : null, FALLBACK_CLEAR_AT);
      if (lands) {
        // The other defenses would cover the attack where it lands.
        const column = defense?.parentElement;
        for (const other of column?.parentElement?.children ?? [])
          if (other !== column) fadeOut(other, FALLBACK_CLEAR_AT);
        // The jump happens off screen.
        move(attack, [1128, -560, 2, -30], FALL_AT, 0);
        move(attack, [1224, 176, 2, 4], FALL_AT, FALL, out);
        play(el, shake(4), FALL_SHAKE_AT, SHAKE);
        end = FALLBACK_FADE_AT;
        length = FALLBACK_LENGTH;
      } else if (fallback) {
        end = FALLBACK_HIT_FADE_AT;
        length = FALLBACK_HIT_LENGTH;
      } else {
        // Deflect takes the attack's place, where the target list draws it
        move(defense, [348, 176, 2, -4], h + 0.55, 0.45, io);
        end = DEFLECT_FADE_AT;
        length = DEFLECT_LENGTH;
      }
    }

    if (!deflect || lands) {
      // The board swaps: all green, mirrored unseen, then the attack's red
      // comes in from the right
      const split = (a: number, b: number, at: number, easing: string) => {
        [attackHalf, defenseHalf].forEach((half, i) =>
          play(
            half,
            [{ clipPath: halves(a)[i] }, { clipPath: halves(b)[i] }],
            at,
            0.45,
            easing,
          ),
        );
        play(
          diagonal,
          [
            { translate: `${a - 1040}px 0px` },
            { translate: `${b - 1040}px 0px` },
          ],
          at,
          0.45,
          easing,
        );
      };
      split(1040, -260, h + 0.15, io);
      if (!chain) play(backdrop, [{ scale: "-1 1" }], h + 0.5, 0);
      split(-260, 1040, h + 0.5, out);
      // Where the chained board draws the used defense: its 9deg inside
      // the attack's 4deg tilt, measured (the reference's 1622, 330, 9 is
      // 23 px and 4deg off it).
      move(defense, [1616.6, 353.1, 1.3, 13], h + 0.5, 0.5, io);
      // In a chain, the used card it lands on gives way to it.
      if (!deflect) fadeOut(chain ? attack?.children[1] : null, h + 0.5);
    }

    // Into the next moment. A hit that follows takes the attack card from here.
    const keep = !deflect && copy.hitFollows ? attack : null;
    for (const part of el.children)
      if (part !== region) play(part, [{ opacity: 0 }], end, FADE);
    for (const part of region.children)
      if (!keep || !part.contains(keep))
        play(part, [{ opacity: 0 }], end, FADE);
    after(length, onDone);

    return stop;
  }, [copy, onDone]);

  if (!copy) return null;
  return (
    // The stone is drawn here, not by the copy, so it can fade while a
    // kept attack card stays.
    <div
      ref={root}
      className="absolute inset-0 [&>[role=region]]:bg-transparent [&>[role=region]]:bg-none"
    >
      <div className="absolute -inset-x-(--bleed) inset-y-0 texture-stone" />
      <AttackCountdown {...copy.props} />
      {copy.defense === "deflect" && (
        <div
          data-wave
          className={`absolute top-[169px] h-[504px] w-[372px] rounded-[44px] border-8 border-gold-260 opacity-0 ${copy.chain ? "left-[524px]" : "left-[1024px]"}`}
        />
      )}
    </div>
  );
}
