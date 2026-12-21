import { useLayoutEffect, useRef, useState } from "react";

import { AfterMissPrompt } from "../components/AfterMissPrompt/AfterMissPrompt";
import { Card } from "../components/Card/Card";
import { HAND_APART } from "../components/idle";
import { footer } from "../components/StageFooter/variants";
import { placesOf, wellOf } from "../components/StageFooter/wells";
import type { PublicView } from "../engine/types";
import { HAND_SLIDE } from "./anim-card-play.timing";
import {
  detailsBox,
  ease,
  home,
  leftFrom,
  moveHand,
  partsRoot,
  reducedMotion,
  timeline,
  track,
} from "./motion";
import {
  counterOf,
  flyTo,
  guessesLeft,
  panelOf,
  SG,
  selfPlay,
  target,
  VD,
  type SelfPlay,
} from "./self-play";
import { dip, SLIDE } from "./turn-slide.timing";
import { covered, handOf, useUndone } from "./undone-play";

const { io, out } = ease;

const sceneOf = (before: PublicView, after: PublicView) =>
  covered(after) || reducedMotion() ? null : selfPlay(before, after);

/**
 * Second Chance and Extra Life, played with nothing to pick: the card flies to
 * the player's name, whose plate dips, or to their guesses left, which go up.
 * Not an event's scene: see `useUndone`, so any action by the host drops it.
 */
export function SelfPlay({ view }: { view: PublicView }) {
  const { scene, key, onDone } = useUndone(view, sceneOf);
  return scene && <SelfScene key={key} scene={scene} onDone={onDone} />;
}

const DIP = SLIDE.hit.down + SLIDE.hit.back;

function SelfScene({ scene, onDone }: { scene: SelfPlay; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const { before, card, player, index } = scene;
  // Its turn time stops, as PickCopy's does.
  const [now] = useState(Date.now);

  useLayoutEffect(() => {
    const layer = root.current;
    const main = partsRoot(layer);
    if (!layer || !main) return onDone();
    const { after, held, waiting } = scene;
    const { play, after: later, stop } = timeline();
    const part = (name: string) =>
      layer.querySelector<HTMLElement>(`[data-part="${name}"]`);
    const goal = target(main, layer, after, player, card);
    // Played from its details: CardDetailsMotion flies the big card.
    const fromDetails = !!detailsBox(player, card);

    moveHand(
      play,
      main,
      layer,
      { index, change: "out", held, waiting },
      0,
      HAND_SLIDE,
    );

    const panel = panelOf(main, after, player);
    let restore = () => {};

    if (card === "second-chance") {
      const prompt = part("after-miss");
      const flying = part("after-miss-card");
      // Not from its details: the pause offers no Jogar, only Usar.
      if (!goal) play(prompt, [{ opacity: 0 }, { opacity: 0 }], 0, SG.fly);
      else if (prompt && flying) {
        const shadow = getComputedStyle(flying).boxShadow;
        for (const el of [...(flying.parentElement?.children ?? [])])
          if (el !== flying)
            play(el, [{ opacity: 1 }, { opacity: 0 }], 0, SG.text);
        play(
          flying,
          [
            { boxShadow: shadow },
            // The same shadows with every color clear
            { boxShadow: shadow.replace(/[\w-]+\([^)]*\)/g, "transparent") },
          ],
          0,
          SG.text,
        );
        play(
          prompt.firstElementChild,
          [{ opacity: 1 }, { opacity: 0 }],
          0,
          SG.veil,
          io,
        );
        const rest = home(flying, layer);
        flyTo(play, flying, rest, rest, goal, SG.fly, SG.gone);
      }
      // As PlayerRow dips the plate with the content it lands on
      const plate = main.querySelector('[data-part="plate"]');
      const dipped = plate
        ? [
            plate,
            ...(panel?.querySelectorAll(
              ":scope > :not([data-stone], [data-copy])",
            ) ?? []),
          ]
        : [panel];
      for (const el of dipped) play(el, dip, SG.fly, DIP);
      later(SG.fly + DIP, onDone);
    } else {
      const flying = part("self-card");
      const from = leftFrom(main, layer, index, held, waiting);
      if (fromDetails || !goal || !from)
        play(flying, [{ opacity: 0 }, { opacity: 0 }], 0, VD.fly);
      else if (flying)
        flyTo(
          play,
          flying,
          home(flying, layer),
          from,
          goal,
          VD.fly,
          VD.gone,
          "--idle-hand",
        );

      const [size, up, back] = VD.pop;
      const number = counterOf(panel, after, player)?.querySelector("span");
      if (number) {
        // Drawn over React's number by `[data-held]` in index.css, which stays as it is.
        number.dataset.held = String(guessesLeft(before, player));
        restore = () => delete number.dataset.held;
        // It changes and swells in the same frame, on the same timer.
        later(VD.fly, () => {
          restore();
          track(play, number, { scale: 1 }, [
            [0, up, { scale: size }, out],
            [up, back, { scale: 1 }, io],
          ]);
        });
      }
      later(VD.fly + up + back, onDone);
    }
    return () => {
      stop();
      restore();
    };
  }, [scene, player, card, index, before, onDone]);

  const single = before.settings.screenMode === "single";
  const phase = before.phase;
  const held = handOf(before, player)[index];
  const { waiting } = scene;
  return (
    <div
      ref={root}
      data-part="self-play"
      data-playing
      className="absolute inset-0"
    >
      {card === "second-chance" &&
        phase.kind === "afterMiss" &&
        before.countdown && (
          <div inert className="absolute -inset-x-(--bleed) inset-y-0">
            <AfterMissPrompt
              layout="stage"
              playerName={
                before.players.find((p) => p.id === player)?.name ?? player
              }
              cards={phase.cards}
              miss={
                phase.missed
                  ? { kind: "letter", letter: phase.missed }
                  : { kind: "guess" }
              }
              countdown={before.countdown}
              now={now}
              // Only the single screen's card is a button.
              onOpenCard={single ? noop : undefined}
            />
          </div>
        )}
      {card === "extra-life" && held && (
        <div data-part="self-card" className="absolute top-0 left-0">
          {/* As the hand drew it, floating in step with it */}
          <Card
            card={held}
            size="hand"
            narrow={placesOf(scene.held + 1, waiting) > 3}
            className={footer({
              places: placesOf(scene.held + 1, waiting),
            }).card()}
            idle="float"
            idleAt={wellOf(index, waiting) * HAND_APART}
          />
        </div>
      )}
    </div>
  );
}

const noop = () => {};
