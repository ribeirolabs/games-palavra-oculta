import { useLayoutEffect, useRef, useState } from "react";

import { RoundEnd } from "../components/RoundEnd/RoundEnd";
import {
  LETTER_POINTS,
  stageZoom,
  TILE_HEIGHT,
  wraps,
} from "../components/WordBoard/rows";
import { raised } from "../components/WordBoard/variants";
import { t } from "../i18n";
import type { AnimationProps } from ".";
import { POINTS_POP, POINTS_POP_AT } from "./anim-round-end.timing";
import { ease, extraHeight, reducedMotion, timeline, toLayer } from "./motion";

const { out, io, inn, back } = ease;

// The design's easings as functions, for the moves drawn frame by frame.
const curve = {
  out: (p: number) => 1 - (1 - p) ** 3,
  io: (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2),
  inn: (p: number) => p ** 3,
  back: (p: number) => 1 + 2.4 * (p - 1) ** 3 + 1.4 * (p - 1) ** 2,
};

const GLOW = "var(--shadow-glow-gold)";
const NO_GLOW = "0 0 24px 3px transparent";
const turnY = (deg: number) => `perspective(1400px) rotateY(${deg}deg)`;

/** The innermost element under `root` whose text is exactly `text`. */
function byText(root: Element, text: string): HTMLElement | null {
  let found: HTMLElement | null = null;
  for (const el of root.querySelectorAll<HTMLElement>("*"))
    if (el.textContent === text) found = el;
  return found;
}

/** Comes in from `dy` px below, fading in. */
const come = (dy: number): Keyframe[] => [
  { translate: `0 ${dy}px`, opacity: 0 },
  { translate: "0 0", opacity: 1 },
];

/**
 * The round end arriving: the hidden tiles turn over on the stage, the word
 * travels up, the headline lands, the pedestals rise, the guesser's grows,
 * then the rank arrows and the last-place card. Scenes "Acertou a palavra",
 * "Palavra completa" and "Ninguém acertou" of the design's animations.
 */
export default function RoundEndAnimation({
  event,
  view,
  onDone,
}: AnimationProps) {
  const root = useRef<HTMLDivElement>(null);
  // Frozen at mount: the copy draws the frame the round-end moment shows.
  const [scene] = useState(() => {
    if (event.kind !== "roundEnded") return null;
    return {
      revealed: event.revealed,
      tiles: view.tiles,
      props: {
        round: view.roundNumber,
        end: event.end,
        prizePosition: view.prizePosition,
        players: view.players.map(({ id, name, score, roundPoints }) => ({
          id,
          name,
          score,
          roundPoints,
        })),
        lastPlace: view.afterRound?.lastPlace ?? [],
        podium: view.afterRound?.podium ?? false,
      },
    };
  });
  // The positions still hidden start hidden, and turn one by one.
  const [tiles, setTiles] = useState(() =>
    scene
      ? scene.tiles.map((c, i) => (scene.revealed.includes(i) ? null : c))
      : [],
  );

  useLayoutEffect(() => {
    const el = root.current;
    // The RoundEnd copy, inside the wrapper that reaches the stage's sides
    const screen = el?.firstElementChild?.firstElementChild;
    if (!scene || !el || !screen || reducedMotion()) {
      onDone();
      return;
    }
    const { revealed, props } = scene;
    const { end, players } = props;
    const { play, after, stop } = timeline();
    const cleanups: (() => void)[] = [];

    // ---------- measure first: every play() moves its target at once
    const board = [...screen.querySelectorAll('[role="group"]')].find(
      (g) => g.getAttribute("aria-label") === t("ui-word.board"),
    );
    const wordBox = board?.parentElement?.parentElement;
    const boardBox = board && toLayer(board, el);
    // The k-th tile drawn: spaces and hyphens draw none.
    const tileImgs = board
      ? [...board.querySelectorAll<HTMLElement>('[role="img"]')]
      : [];
    const tileAt = (pos: number) =>
      tileImgs[
        scene.tiles.slice(0, pos).filter((c) => c !== " " && c !== "-").length
      ];
    const label = byText(
      screen,
      t("ui-round-end.round", { round: props.round }),
    );
    const labelY = label && toLayer(label, el).y;
    const title = screen.querySelector("h2");
    const detail = title?.nextElementSibling;
    const light = screen.firstElementChild;
    const diamonds = end.kind === "guessed" ? light?.nextElementSibling : null;
    const bar = byText(
      screen,
      props.podium
        ? t("ui-round-end.podiumNext")
        : t("ui-round-end.nextRound", { round: props.round + 1 }),
    )?.parentElement;
    // Row order, as RoundEnd sorts it (stable, so ties keep turn order)
    const row = [...players].sort((a, b) => b.score - a.score);
    const columns = row.flatMap((p) => {
      const name = byText(screen, p.name);
      const column = name?.parentElement?.parentElement?.parentElement;
      if (!name || !column) return [];
      const box = toLayer(column, el);
      return [
        { player: p, name, column, box, zoom: box.h / column.offsetHeight },
      ];
    });
    const imgs = [...screen.querySelectorAll<HTMLElement>('[role="img"]')];
    const named = (labels: string[]) =>
      imgs.filter((img) => labels.includes(img.getAttribute("aria-label")!));
    const arrows = named(
      players.flatMap((_, i) => [
        t("ui-round-end.up", { n: i + 1 }),
        t("ui-round-end.down", { n: i + 1 }),
      ]),
    );
    const freeCards = named([t("ui-round-end.freeCard")]).map((card) => {
      const at = columns.find((c) => c.column.contains(card));
      const box = toLayer(card, el);
      // Decision 56: it pops in over the centre of its pedestal
      const dx = at
        ? (at.box.x + at.box.w / 2 - (box.x + box.w / 2)) / at.zoom
        : 0;
      return { card, dx };
    });
    const lightOpacity = light ? getComputedStyle(light).opacity : "1";
    // The stage tile's height over the copy's: the word's travel scale.
    const tileH = tileImgs[0] && toLayer(tileImgs[0], el).h;
    // Two rows have no room under a tile: the points sit inside it.
    const wrapped = wraps(scene.tiles);

    // ---------- "A palavra vira": the tiles still hidden turn over
    const n = revealed.length;
    const turning = end.kind !== "completed" && n > 0;
    const guessed = end.kind === "guessed";
    const d = guessed ? 0.5 : 0.65;
    const gap = guessed ? Math.min(0.4, 1.6 / (n - 1)) : 0.14;
    const L = turning ? 0.3 + gap * (n - 1) + d + (guessed ? 0.7 : 1.03) : 0;
    if (turning)
      revealed.forEach((pos, j) => {
        const at = 0.3 + gap * j;
        const img = tileAt(pos);
        const part = img?.parentElement;
        after(at + d / 2, () =>
          setTiles((now) =>
            now.map((c, i) => (i === pos ? scene.tiles[i]! : c)),
          ),
        );
        if (!img || !part) return;
        play(
          img,
          [
            { transform: turnY(0), easing: inn },
            { offset: 0.5, transform: turnY(90) },
            { offset: 0.5, transform: turnY(-90), easing: out },
            { transform: turnY(0) },
          ],
          at,
          d,
        );
        // It lifts, and stays lifted
        play(
          part,
          [{ translate: "0 0" }, { translate: "0 -28px" }],
          at,
          d,
          out,
        );
        if (!guessed) return;
        const { position, borderRadius } = part.style;
        Object.assign(part.style, {
          position: "relative",
          borderRadius: "30px",
        });
        play(
          part,
          [{ boxShadow: NO_GLOW }, { boxShadow: GLOW }],
          at + d / 2,
          d / 2,
          out,
        );
        // "+2" pops in under the tile, or in place inside it on two rows
        const chip = document.createElement("div");
        chip.className = wrapped ? raised().badge() : raised().chip();
        chip.textContent = `+${LETTER_POINTS}`;
        part.append(chip);
        cleanups.push(() => {
          chip.remove();
          Object.assign(part.style, { position, borderRadius });
        });
        if (wrapped) {
          // No fade: hidden until the pop, then it grows in place
          const lead = POINTS_POP_AT / (POINTS_POP_AT + POINTS_POP);
          play(
            chip,
            [
              { opacity: 0, scale: "0.6" },
              { offset: lead, opacity: 0, scale: "0.6" },
              { offset: lead, opacity: 1, scale: "0.6", easing: back },
              { opacity: 1, scale: "1" },
            ],
            at,
            POINTS_POP_AT + POINTS_POP,
          );
        } else
          play(
            chip,
            [
              { translate: "0 -26px", scale: "0.6", opacity: 0 },
              { translate: "0 0", scale: "1", opacity: 1 },
            ],
            at + POINTS_POP_AT,
            POINTS_POP,
            back,
          );
      });

    // ---------- "Fim da rodada": the word travels up, the screen arrives
    if (wordBox && boardBox && tileH) {
      const s = (TILE_HEIGHT * stageZoom(scene.tiles)) / tileH;
      const dx = 960 - (boardBox.x + boardBox.w / 2);
      // The stage word, centred at 499 and half the extra height lower
      const dy = 499 + extraHeight(el) / 2 - (boardBox.y + boardBox.h / 2);
      play(
        wordBox,
        [
          { translate: `${dx}px ${dy}px`, scale: String(s) },
          { translate: "0 0", scale: "1" },
        ],
        L + 0.2,
        0.65,
        io,
      );
    }
    if (labelY !== null)
      play(label, come(738 + extraHeight(el) / 2 - labelY), L + 0.42, 0.5, out);
    play(light, [{ opacity: 0 }, { opacity: lightOpacity }], L + 0.45, 0.6);
    play(diamonds, [{ opacity: 0 }, { opacity: 1 }], L + 0.45, 0.6);

    const b = L + 0.8;
    if (end.kind === "guessed") {
      const origin = "50% 35%";
      play(
        title,
        [
          { scale: "1.16", opacity: 0, transformOrigin: origin },
          { scale: "1", opacity: 1, transformOrigin: origin },
        ],
        b - 0.02,
        0.3,
        out,
      );
    } else if (end.kind === "completed") {
      play(title, come(24), b, 0.45, out);
      play(detail, come(12), b + 0.3, 0.4, out);
    } else {
      play(title, come(16), b + 0.05, 0.5, out);
      play(detail, come(10), b + 0.4, 0.4, out);
    }

    // ---------- "Pedestais": they rise, last in the row first
    const [rise, riseGap, riseFor] =
      end.kind === "guessed"
        ? [b + 0.5, 0.1, 0.6]
        : end.kind === "completed"
          ? [b + 0.8, 0.08, 0.7]
          : [b + 0.95, 0, 0.8];
    // A completed word shows the row as it was, then "Bia passa Nina"
    const before =
      end.kind === "completed"
        ? [...columns].sort(
            (a, b) =>
              b.player.score -
              b.player.roundPoints -
              (a.player.score - a.player.roundPoints),
          )
        : columns;
    const c = rise + riseGap * (columns.length - 1) + riseFor;
    const z = c + 0.6;
    [...before].reverse().forEach((col, i) => {
      const { column, box, zoom } = col;
      const start = rise + riseGap * i;
      const below: Keyframe = {
        translate: `0 ${(1080 + extraHeight(el) - box.y) / zoom}px`,
      };
      const was = before.indexOf(col);
      const now = columns.indexOf(col);
      // From its old place to its new one, in its own px
      const dx = (columns[was]!.box.x - box.x) / zoom;
      const from = { transform: `translateX(${dx}px)` };
      const home = { transform: "translateX(0)" };
      if (was > now) play(column, [from, home], z + 0.2, 0.55, io);
      if (was < now) {
        play(column, [from, home], z + 0.5, 0);
        // Rise, then drop out of the way and come back up in the new place
        const span = z + 1 - start;
        play(
          column,
          [
            { ...below, easing: out },
            { offset: riseFor / span, translate: "0 0" },
            { offset: (z - start) / span, translate: "0 0", easing: inn },
            { offset: (z + 0.36 - start) / span, translate: "0 335px" },
            {
              offset: (z + 0.55 - start) / span,
              translate: "0 335px",
              easing: out,
            },
            { translate: "0 0" },
          ],
          start,
          span,
        );
        return;
      }
      play(column, [below, { translate: "0 0" }], start, riseFor, out);
    });

    // ---------- "O pedestal cresce": the guesser's grows by the points won
    let frame = 0;
    const grower =
      end.kind === "guessed"
        ? columns.find((col) => col.player.id === end.by)
        : undefined;
    if (grower) {
      const f = c + 0.45;
      const grow = 1.1;
      const { player, name } = grower;
      const pedestal = name.parentElement!.parentElement!;
      const body = pedestal.children[2];
      const band = body?.children[0];
      const score = body?.children[1]?.firstChild;
      const topScore = Math.max(...players.map((p) => p.score));
      // Pedestal's own formula
      const height = (s: number) =>
        74 + 210 * (topScore > 0 ? Math.min(s / topScore, 1) : 0);
      const from = player.score - player.roundPoints;
      const other = columns.find((col) => col !== grower)?.name;
      if (other)
        play(
          name,
          [
            { color: getComputedStyle(other).color },
            { color: getComputedStyle(name).color },
          ],
          f,
          0.3,
        );
      play(
        body,
        [
          { height: `${height(from)}px` },
          { height: `${height(player.score)}px` },
        ],
        f,
        grow,
        io,
      );
      // The band opens under the name and pushes the score down, "+n" growing
      if (band instanceof HTMLElement) {
        const { height: tall, fontSize } = getComputedStyle(band);
        play(
          band,
          [
            { height: "0px", fontSize: "0px" },
            { height: tall, fontSize },
          ],
          f,
          grow,
          io,
        );
      }
      play(
        body?.children[1],
        [
          { scale: "1", easing: out },
          { offset: 0.1 / 0.32, scale: "1.16", easing: io },
          { scale: "1" },
        ],
        f + grow,
        0.32,
      );
      if (score) {
        // The score counts up with the growth
        score.nodeValue = String(from);
        after(f, () => {
          const start = performance.now();
          const count = (now: number) => {
            const p = Math.min(Math.max(now - start, 0) / 1000 / grow, 1);
            score.nodeValue = String(
              Math.round(from + player.roundPoints * curve.io(p)),
            );
            if (p < 1) frame = requestAnimationFrame(count);
          };
          count(start);
        });
        cleanups.push(() => (score.nodeValue = String(player.score)));
      }
    }

    const e =
      end.kind === "guessed"
        ? c + 0.45 + 1.1 + 0.8
        : end.kind === "completed"
          ? c + 2.55
          : c + 0.7;

    // ---------- the rank arrows, then "Carta para o último"
    const arrowsAt = end.kind === "completed" ? e - 1.07 : e - 0.6;
    arrows.forEach((arrow, i) =>
      play(arrow, come(14), arrowsAt + 0.25 * i, 0.28, out),
    );
    freeCards.forEach(({ card, dx }) => {
      // The name, centred alone, makes room for the card
      const name = columns.find((col) => col.column.contains(card))?.name;
      play(
        name,
        [
          { transform: `translateX(${(card.offsetWidth + 14) / 2}px)` },
          { transform: "translateX(0)" },
        ],
        e + 0.9,
        0.3,
        io,
      );
      play(card, [{ opacity: 0 }, { opacity: 1 }], e, 0.12);
      // x and y ease apart over the same moments: drawn frame by frame
      const x = (s: number) =>
        s < 1
          ? dx
          : s < 1.2
            ? dx + (6 - dx) * curve.out((s - 1) / 0.2)
            : 6 - 6 * curve.io(Math.min((s - 1.2) / 0.14, 1));
      const y = (s: number) =>
        s < 0.36
          ? -64 - 48 * curve.back(s / 0.36)
          : s < 1
            ? -112
            : -112 * (1 - curve.inn(Math.min((s - 1) / 0.34, 1)));
      const steps = 67; // every 0.02 s over 1.34 s
      play(
        card,
        Array.from({ length: steps + 1 }, (_, k) => {
          const s = (1.34 * k) / steps;
          return { translate: `${x(s)}px ${y(s)}px` };
        }),
        e,
        1.34,
      );
      const total = 1.57;
      play(
        card,
        [
          { scale: "0.7", easing: back },
          { offset: 0.36 / total, scale: "2.4" },
          { offset: 1 / total, scale: "2.4", easing: inn },
          { offset: 1.34 / total, scale: "1", easing: out },
          { offset: 1.43 / total, scale: "1.16", easing: io },
          { scale: "1" },
        ],
        e,
        total,
      );
    });

    // ---------- the bar, then the hold
    const barAt = freeCards.length > 0 ? e + 1.5 : e;
    play(bar, come(14), barAt, 0.35, out);
    after(barAt + 0.35 + 2.2, onDone);

    return () => {
      stop();
      cancelAnimationFrame(frame);
      cleanups.forEach((fn) => fn());
    };
  }, [scene, onDone]);

  return (
    // The root stays 1920 wide for toLayer; only the copy reaches the sides.
    <div ref={root} className="absolute inset-0">
      {scene && (
        <div className="absolute -inset-x-(--bleed) inset-y-0">
          <RoundEnd {...scene.props} tiles={tiles} />
        </div>
      )}
    </div>
  );
}
