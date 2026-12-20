import { useLayoutEffect, useRef, useState } from "react";

import { pedestalHeights } from "../components/RoundEnd/heights";
import { RoundEnd } from "../components/RoundEnd/RoundEnd";
import { stageZoom, TILE_HEIGHT, wraps } from "../components/WordBoard/rows";
import { raised } from "../components/WordBoard/variants";
import {
  roundBands,
  tilePoints,
  tollTotal,
  type RoundBands,
} from "../engine/roundPoints";
import { t } from "../i18n";
import type { AnimationProps } from ".";
import {
  BAR,
  DOUBLE_AFTER,
  DOUBLE_OPEN,
  GROW,
  GROW_AT,
  POINTS_POP,
  POINTS_POP_AT,
  roundEndSteps,
  TOLL_HOLD,
  TOLL_MOVE,
  TURN_AT,
} from "./anim-round-end.timing";
import {
  curve,
  ease,
  extraHeight,
  reducedMotion,
  timeline,
  toLayer,
  track,
  type Step,
} from "./motion";

const { out, io, inn, back } = ease;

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
 * travels up, the headline lands, the pedestals rise, the guesser's grows, a
 * Toll's part moves to the player who takes it, then the rank arrows and the
 * last-place card. Scenes "Acertou a palavra", "Palavra completa" and "Ninguém
 * acertou" of the design's animations.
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
        players: view.players.map(
          ({ id, name, score, roundPoints, doublePoints }) => ({
            id,
            name,
            score,
            roundPoints,
            doublePoints,
          }),
        ),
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
    const { play, after, count, stop } = timeline();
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

    // ---------- "A palavra vira": the tiles still hidden turn over
    const guessed = end.kind === "guessed";
    const {
      turning,
      turnFor: d,
      turnGap: gap,
      turned: L,
      titleAt: b,
      riseAt: rise,
      riseGap,
      riseFor,
      risen: c,
      freeCardAt: e,
      barAt,
      length,
    } = roundEndSteps({
      end,
      revealed: revealed.length,
      players: players.length,
      freeCard: props.lastPlace.length > 0,
    });
    if (turning)
      revealed.forEach((pos, j) => {
        const at = TURN_AT + gap * j;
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
        // "+2", or what the letter paid, pops in place inside the tile
        const badge = document.createElement("div");
        badge.className = raised().badge();
        badge.textContent = `+${tilePoints(end, revealed.length)}`;
        part.append(badge);
        cleanups.push(() => {
          badge.remove();
          Object.assign(part.style, { position, borderRadius });
        });
        // No fade: hidden until the pop, then it grows in place
        const lead = POINTS_POP_AT / (POINTS_POP_AT + POINTS_POP);
        play(
          badge,
          [
            { opacity: 0, scale: "0.6" },
            { offset: lead, opacity: 0, scale: "0.6" },
            { offset: lead, opacity: 1, scale: "0.6", easing: back },
            { opacity: 1, scale: "1" },
          ],
          at,
          POINTS_POP_AT + POINTS_POP,
        );
        // It takes the prize star's place, the only svg on an open tile
        after(at + POINTS_POP_AT, () => {
          const star = img.querySelector("svg");
          if (star) star.style.visibility = "hidden";
        });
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

    // ---------- the pedestals at each moment: before the guess, with the word
    // without Double in, with Double's part of it in, and after any Toll. They
    // differ only after a guess.
    const topScore = Math.max(...players.map((p) => p.score));
    const taken = tollTotal(end);
    const times = (end.kind === "guessed" && end.doubleTimes) || 1;
    const wordDouble = (end.kind === "guessed" && end.doublePoints) || 0;
    const finalRow = columns.map(({ player }) => ({
      score: player.score,
      bands: roundBands(player, end),
    }));
    /** The guesser's word before any Toll, Double's part included. */
    const wholeOf = (word: number) => word + taken + wordDouble;
    type Row = { score: number; bands: RoundBands }[];
    const startRow: Row = finalRow.map(
      ({ score, bands: { word, toll = 0, letters, double = 0 } }) =>
        word
          ? {
              score: score - word - wordDouble,
              bands: { letters, double: double - wordDouble },
            }
          : { score: score - toll, bands: { letters, double } },
    );
    const landedRow: Row = startRow.map((start, i) => {
      const { word } = finalRow[i]!.bands;
      if (!word) return start;
      const plain = wholeOf(word) / times;
      return {
        score: start.score + plain,
        bands: { ...start.bands, word: plain },
      };
    });
    const doubledRow: Row = landedRow.map((landed, i) => {
      const { word } = finalRow[i]!.bands;
      if (!word || times === 1) return landed;
      const { word: plain = 0, double = 0 } = landed.bands;
      const whole = wholeOf(word);
      return {
        score: startRow[i]!.score + whole,
        bands: { ...landed.bands, double: double + whole - plain },
      };
    });
    const startHeights = pedestalHeights(startRow, topScore);
    // Over the top score it goes 24 px higher, or no higher under two rows
    const cap = wraps(scene.tiles) ? 284 : 308;
    const landedHeights = pedestalHeights(landedRow, topScore, cap);
    const doubledHeights = pedestalHeights(doubledRow, topScore, cap);
    const finalHeights = pedestalHeights(finalRow, topScore);

    // ---------- "Pedestais": they rise, last in the row first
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
    const z = c + 0.6;
    [...before].reverse().forEach((col, i) => {
      const { column, box, zoom } = col;
      const start = rise + riseGap * i;
      const was = before.indexOf(col);
      const now = columns.indexOf(col);
      // `box` has the final height; one that starts taller goes further down
      const taller = Math.max(startHeights[now]! - finalHeights[now]!, 0);
      const below: Keyframe = {
        translate: `0 ${(1080 + extraHeight(el) - box.y) / zoom + taller}px`,
      };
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

    // ---------- "O pedestal cresce": the guesser's grows by the points won,
    // and any other that has to keep its place in the order
    const growAt = c + GROW_AT;
    // "O Dobro entra": only after a doubled word
    const doubleAt = growAt + GROW + DOUBLE_AFTER;
    const grown = times > 1 ? doubleAt + DOUBLE_OPEN : growAt + GROW;
    const moveAt = grown + TOLL_HOLD;
    const movedAt = moveAt + TOLL_MOVE;
    const partsOf = ({ name }: (typeof columns)[number]) => {
      const body = name.parentElement!.parentElement!.children[2];
      const part = (name: string) =>
        body?.querySelector(`:scope > [data-part="${name}"]`);
      return {
        body,
        word: part("word"),
        toll: part("toll"),
        double: part("double"),
        score: part("score"),
      };
    };
    /** The band opens under the name and pushes the score down, its content growing. */
    const open = (
      band: Element | null | undefined,
      at: number,
      duration: number,
    ) => {
      if (!band) return;
      const { height: tall, fontSize } = getComputedStyle(band);
      play(
        band,
        [
          { height: "0px", fontSize: "0px" },
          { height: tall, fontSize },
        ],
        at,
        duration,
        io,
      );
    };
    const pop = (score: Element | null | undefined, at: number) =>
      play(
        score,
        [
          { scale: "1", easing: out },
          { offset: 0.1 / 0.32, scale: "1.16", easing: io },
          { scale: "1" },
        ],
        at,
        0.32,
      );
    /** A number on a pedestal: the last text, after a band's icon and "+". */
    const numberOf = (el: Element | null | undefined, final: number) => {
      const text = el?.lastChild;
      if (text) cleanups.push(() => (text.nodeValue = String(final)));
      return text;
    };
    columns.forEach((col, i) => {
      const height = (heights: number[]) => ({ height: `${heights[i]}px` });
      const from = startHeights[i];
      const top = landedHeights[i];
      if (from === top && top === finalHeights[i]) return;
      const steps: Step[] = [[growAt, GROW, height(landedHeights), io]];
      if (times > 1)
        steps.push([doubleAt, DOUBLE_OPEN, height(doubledHeights), io]);
      if (taken > 0) steps.push([moveAt, TOLL_MOVE, height(finalHeights), io]);
      track(play, partsOf(col).body, height(startHeights), steps);
    });
    columns.forEach((col, i) => {
      const { word, toll, double: doubleFinal } = finalRow[i]!.bands;
      const from = startRow[i]!.score;
      const final = col.player.score;
      const parts = partsOf(col);
      const { score } = parts;
      if (word) {
        const band = parts.word;
        // The word without Double, then with it, before the Toll took its part
        const landed = landedRow[i]!.score;
        const peak = doubledRow[i]!.score;
        const full = landedRow[i]!.bands.word!;
        const other = columns.find((column) => column !== col)?.name;
        if (other)
          play(
            col.name,
            [
              { color: getComputedStyle(other).color },
              { color: getComputedStyle(col.name).color },
            ],
            growAt,
            0.3,
          );
        open(band, growAt, GROW);
        pop(score, taken > 0 ? movedAt : grown);
        const total = numberOf(score, final);
        const gain = numberOf(band, word);
        // Both count up with the growth, then down with the Toll
        if (total) count(total, from, landed, growAt, GROW);
        if (gain) count(gain, 0, full, growAt, GROW);
        // Each `count` writes its first value at once, so these wait.
        // Double's band opens, or counts on from its letters' part.
        if (times > 1) {
          const { double: wasDouble = 0 } = startRow[i]!.bands;
          const peakDouble = doubledRow[i]!.bands.double!;
          const dbl = numberOf(parts.double, doubleFinal!);
          if (!wasDouble) open(parts.double, doubleAt, DOUBLE_OPEN);
          if (dbl) dbl.nodeValue = String(wasDouble);
          after(doubleAt, () => {
            if (total) count(total, landed, peak, 0, DOUBLE_OPEN);
            if (dbl) count(dbl, wasDouble, peakDouble, 0, DOUBLE_OPEN);
          });
          if (taken > 0)
            after(moveAt, () => {
              if (dbl) count(dbl, peakDouble, doubleFinal!, 0, TOLL_MOVE);
            });
        }
        if (taken > 0)
          after(moveAt, () => {
            if (total) count(total, peak, final, 0, TOLL_MOVE);
            if (gain) count(gain, full, word, 0, TOLL_MOVE);
          });
      } else if (toll) {
        // "Pedágio": each player who tolled the guess takes their part
        const band = parts.toll;
        open(band, moveAt, TOLL_MOVE);
        pop(score, movedAt);
        const total = numberOf(score, final);
        const share = numberOf(band, toll);
        if (total) count(total, from, final, moveAt, TOLL_MOVE);
        if (share) count(share, 0, toll, moveAt, TOLL_MOVE);
      }
    });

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
    play(bar, come(14), barAt, BAR, out);
    after(length, onDone);

    return () => {
      stop();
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
