import { useLayoutEffect, useRef, useState } from "react";

import { IncomingCard } from "../components/IncomingCard/IncomingCard";
import { waitingOf } from "../components/StageFooter/wells";
import { HANDOVER } from "../hooks/useRevealing";
import type { AnimationProps } from ".";
import { isHeldCard } from "../engine/view";
import {
  BOUNCE_DOWN,
  BOUNCE_UP,
  discardSteps,
  ENTER,
  ENTER_AT,
  FALL,
  FALL_AT,
  LIFT,
  SETTLE,
  VEIL,
} from "./anim-discard.timing";
import {
  ease,
  extraHeight,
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
} from "./motion";

const { out, io, inn } = ease;

/** What the scene draws, frozen at mount: the choice as it was on screen. */
function sceneOf({ event, view, before }: AnimationProps) {
  if (event.kind !== "incomingCardResolved") return null;
  const pending = before?.pendingCards.find((p) => p.id === event.pending);
  const player = before?.players.find((p) => p.id === pending?.player);
  if (!pending || !player) return null;
  const now = view.players.find((p) => p.id === player.id);
  // The results stay under the scene until the cards are in place.
  const nextRound =
    before?.phase.kind === "roundEnd" && view.phase.kind !== "roundEnd";
  return {
    pending,
    player,
    // Continuar on a streak card: no choice was on screen, only the card.
    held: isHeldCard(pending, before?.players ?? []),
    discard: event.discard,
    nextRound,
    // The hand after the choice, when the footer shows it
    footer:
      now &&
      !nextRound &&
      view.phase.kind === "turn" &&
      view.turn?.player === player.id
        ? { held: now.hand.length, waiting: waitingOf(now) }
        : null,
    // Another choice comes up under the end of this scene.
    another:
      view.pendingCards.length > 0 && view.events.at(-1)?.id === event.id,
  };
}

/**
 * "Qual carta sai?" is answered: the chosen card falls out of the hand and the
 * new one takes its place, or the new one falls and the hand stays. The end of
 * the design's scene "Ganha com a mão cheia", from "Escolhe o Raio-X" on.
 */
export default function DiscardAnimation(props: AnimationProps) {
  const { onDone } = props;
  const root = useRef<HTMLDivElement>(null);
  const [scene] = useState(() => sceneOf(props));

  useLayoutEffect(() => {
    const layer = root.current;
    const main = partsRoot(layer);
    const fresh = layer?.querySelector<HTMLElement>('[data-part="new-card"]');
    if (!scene || !layer || !main || !fresh || reducedMotion()) {
      onDone();
      return;
    }
    const { play, after, stop } = timeline();
    const { discard, nextRound, footer, another, held } = scene;
    const refused = discard === "new";
    const { handAt, veilAt, settled, length } = discardSteps(
      discard,
      nextRound,
    );
    const hand = [
      ...layer.querySelectorAll<HTMLElement>('[data-part="hand-card"]'),
    ];
    const floor = 1080 + extraHeight(layer);

    /** The footer's own card at `i`, which shows the choice's result already. */
    const real = (i: number) =>
      footer ? handWell(main, i, footer.waiting)?.firstElementChild : undefined;
    /** Where the card at `i` of the hand stays: its place in the footer, or the design's. */
    const rest = (i: number) => {
      const card = real(i);
      if (!card) return { x: 1235 + 201 * i, y: floor - 264, s: 0.95 };
      const { x, y, w } = toLayer(card, layer);
      return { x, y, s: w / 186 };
    };
    const nameTo = (card: Element, i: number, at: number, duration: number) => {
      if (footer)
        sizeName(
          play,
          card,
          { index: i, change: "in", ...footer },
          at,
          duration,
          io,
        );
    };

    // The card that leaves lifts and falls, with its mark. None leaves when the
    // new one takes an empty place.
    const leaving = refused ? fresh : hand[discard];
    if (leaving) {
      const box = home(leaving, layer);
      const s = box.w / 186;
      // The new card grows around its centre, as big as it is.
      const lifted = refused
        ? place(box, box.x - 9, box.y - 52, s + 0.1)
        : place(box, box.x, box.y - 40, 1);
      const fallen = refused
        ? place(box, box.x - 9, floor + 100, s + 0.1, 16)
        : place(box, box.x, floor + 50, 1, 16);
      track(play, leaving, place(box, box.x, box.y, s), [
        [0, LIFT, lifted, out],
        [FALL_AT, FALL, fallen, inn],
      ]);
      track(play, leaving, { opacity: 1 }, [
        [FALL_AT + FALL, 0, { opacity: 0 }],
      ]);
    }
    for (const card of [fresh, ...hand])
      if (card !== leaving)
        play(
          card.querySelector('[data-part="mark"]'),
          [
            { opacity: 1, scale: 1 },
            { opacity: 0, scale: 0.4 },
          ],
          0,
          0.16,
          inn,
        );
    play(
      layer.querySelector('[data-part="caption"]'),
      [
        { opacity: 1, translate: "0 0" },
        { opacity: 0, translate: "0 -16px" },
      ],
      0.1,
      0.2,
      inn,
    );

    if (!refused) {
      const box = home(fresh, layer);
      const { x, y, s } = rest(discard);
      // Over the cards beside its place
      fresh.style.zIndex = "1";
      track(play, fresh, place(box, box.x, box.y, box.w / 186), [
        [ENTER_AT, ENTER, place(box, x, y, s), io],
        [ENTER_AT + ENTER, BOUNCE_UP, place(box, x, y - 4, s + 0.03), out],
        [ENTER_AT + ENTER + BOUNCE_UP, BOUNCE_DOWN, place(box, x, y, s), io],
      ]);
      nameTo(fresh, discard, ENTER_AT, ENTER);
      // A held card's place opens only now, as it heads in, not with its letter.
      if (held && footer && main) {
        const opens = { index: discard, change: "in", ...footer } as const;
        if (placesChange(opens))
          moveHand(play, main, layer, opens, ENTER_AT, ENTER);
      }
    }
    hand.forEach((card, i) => {
      if (card === leaving) return;
      const box = home(card, layer);
      const { x, y, s } = rest(i);
      play(
        card,
        [place(box, box.x, box.y, box.w / 186), place(box, x, y, s)],
        handAt,
        SETTLE,
        io,
      );
      nameTo(card, i, handAt, SETTLE);
    });

    play(
      layer.querySelector('[data-part="veil"]'),
      [{ opacity: 1 }, { opacity: 0 }],
      another ? settled : veilAt,
      another ? HANDOVER : VEIL,
    );
    // The footer's cards take over at once. With another player's hand there,
    // or the shop, these fade.
    // A held card leaves the others where they are.
    for (let i = held ? Number(discard) : 0; i < (footer?.held ?? 0); i++)
      track(play, real(i), { opacity: 0 }, [[settled, 0, { opacity: 1 }]]);
    for (const card of [fresh, ...hand])
      if (card !== leaving)
        play(
          card,
          [{ opacity: 1 }, { opacity: 0 }],
          settled,
          footer ? 0.001 : nextRound ? VEIL : 0.25,
        );
    after(length, onDone);
    return stop;
  }, [scene, onDone]);

  if (!scene) return null;
  const { pending, player, held } = scene;
  return (
    <div ref={root} data-part="discard" className="absolute inset-0">
      <div className="absolute -inset-x-(--bleed) inset-y-0">
        <IncomingCard
          step={held ? "reveal" : "choose"}
          playerName={player.name}
          card={pending.card}
          source={pending.source}
          hand={player.hand}
        />
      </div>
    </div>
  );
}
