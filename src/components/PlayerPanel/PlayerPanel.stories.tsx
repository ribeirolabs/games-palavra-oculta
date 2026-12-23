import type { Meta, StoryObj } from "@storybook/react-vite";

import { useState, type ReactNode } from "react";
import { expect, fn, waitFor, within } from "storybook/test";

import { publicView } from "../../engine/view";
import type {
  CardId,
  HeldCard,
  Player,
  PublicPlayer,
  PublicTimer,
} from "../../engine/types";
import type { LeavingMark } from "../../animations/mark-exit.timing";
import {
  drawnCurrent,
  SLIDE,
  type TurnSlide,
} from "../../animations/turn-slide.timing";
import { makePlayer, makeState, sampleSettings } from "../../fixtures";
import { timelineNow } from "../marks";
import { StreakTray } from "../StreakTray/StreakTray";
import { PlayerPanel, PlayerPlate, PlayerRow } from "./PlayerPanel";

const up = (card: CardId, roundsLeft: number | null = null): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft,
});
const down = (card: CardId = "shield"): HeldCard => ({
  card,
  faceUp: false,
  roundsLeft: null,
});

type Marks = Partial<
  Pick<PublicPlayer, "cursed" | "blocked" | "tolled" | "pressured">
>;
const threeMarks: Marks = { cursed: true, blocked: true, tolled: true };
const allMarks: Marks = { ...threeMarks, pressured: true };

// The tv-round sample. The marks are set on the view's players.
const marks: Record<string, Marks> = {
  leo: { cursed: true },
  nina: { cursed: true },
  davi: { blocked: true },
};

const sample: Player[] = [
  makePlayer("bia", {
    name: "Bia",
    score: 14,
    hand: [down(), up("double")],
    wrongLetters: 1,
  }),
  makePlayer("leo", {
    name: "Leo",
    score: 9,
    hand: [up("card-steal")],
    wrongGuesses: 1,
    wrongLetters: 2,
  }),
  makePlayer("nina", {
    name: "Nina",
    score: 17,
    roundPoints: 4,
    streak: 1,
    hand: [up("block"), up("x-ray"), down()],
    wrongLetters: 1,
  }),
  makePlayer("davi", {
    name: "Davi",
    score: 6,
    hand: [down("reverse"), up("cut-in", 2)],
  }),
  makePlayer("rui", {
    name: "Rui",
    score: 12,
    hand: [up("x-ray"), up("curse"), down()],
    wrongGuesses: 2,
    wrongLetters: 3,
    out: true,
  }),
];

/** The players as the TV sees them. */
function view(players: Player[] = sample) {
  return publicView(
    makeState({
      players,
      settings: { ...sampleSettings, maxWrongLetters: 3 },
      turn: { player: "nina" },
    }),
  ).players.map((p) => ({ ...p, ...marks[p.id] }));
}

const [bia, leo, nina, davi, rui] = view();

/** One player, as the TV sees them, with these marks. */
function one(overrides: Partial<Player>, mark: Marks = {}) {
  return {
    ...view([makePlayer("bia", { name: "Bia", ...overrides })])[0]!,
    ...mark,
  };
}

/** One to four marks, the current player (the third) with four. */
const eightMarks: Marks[] = [
  { tolled: true },
  {},
  allMarks,
  { cursed: true, tolled: true },
  threeMarks,
  { pressured: true },
];

const eight = ["Ana", "Bia", "Caio", "Davi", "Eva", "Gil", "Leo", "Nina"].map(
  (name, i) =>
    one(
      {
        name,
        score: 20 - 2 * i,
        hand: [up("double"), down()].slice(0, i % 3),
        wrongLetters: i % 3,
      },
      eightMarks[i],
    ),
);

/** The admin's player column: 264 to 300 px wide. */
function AdminColumn({
  children,
  className = "w-[300px]",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-none flex-col gap-1.5 bg-iron-895 p-3 ${className}`}
    >
      {children}
    </div>
  );
}

/** A turn timer at `now = 0` with `leftMs` to go, running or paused. */
function timer(leftMs: number, paused = false): PublicTimer {
  return {
    id: "1",
    kind: "turn",
    owner: null,
    durationMs: 60_000,
    endsAt: paused ? null : leftMs,
    remainingMs: leftMs,
  };
}

const meta = {
  title: "Components/PlayerPanel",
  component: PlayerPanel,
  parameters: { layout: "fullscreen" },
  args: {
    player: bia!,
    layout: "tv",
    maxWrongLetters: 3,
    onCardClick: fn(),
  },
  decorators: (Story) => (
    // The stage: 100 px margins, room below for the timer disc.
    <div className="w-480 texture-stone px-[100px] pb-28">
      <Story />
    </div>
  ),
} satisfies Meta<typeof PlayerPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

/** tv-round: Nina plays, cursed, +4, 75 % of her time left. */
export const TvRow: Story = {
  render: (args) => (
    <PlayerRow>
      <PlayerPanel {...args} player={bia!} />
      <PlayerPanel {...args} player={leo!} />
      <PlayerPanel
        {...args}
        player={nina!}
        role="current"
        turnTimer={timer(45_000)}
        now={0}
        streak={<StreakTray streak={1} length={3} />}
      />
      <PlayerPanel {...args} player={davi!} role="next" />
      <PlayerPanel {...args} player={rui!} />
    </PlayerRow>
  ),
};

/** host-panel's left column: Bia's cards open their details. */
export const Admin: Story = {
  args: { layout: "admin" },
  decorators: (Story) => (
    <AdminColumn>
      <Story />
    </AdminColumn>
  ),
  render: (args) => (
    <>
      {view().map((p) => (
        <PlayerPanel
          key={p.id}
          {...args}
          player={p}
          role={
            p.id === "nina" ? "current" : p.id === "davi" ? "next" : undefined
          }
          streak={
            <StreakTray streak={p.streak ?? 0} length={3} size="compact" />
          }
          onCardClick={p.id === "bia" ? args.onCardClick : undefined}
        />
      ))}
    </>
  ),
};

/** Eight players shrink the whole row to 0.64 to fit 1720 px. */
export const EightPlayers: Story = {
  render: (args) => (
    <PlayerRow>
      {eight.map((p, i) => (
        <PlayerPanel
          key={i}
          {...args}
          player={p}
          role={i === 2 ? "current" : undefined}
          turnTimer={timer(30_000)}
          now={0}
          streak={<StreakTray streak={2} length={3} />}
        />
      ))}
    </PlayerRow>
  ),
};

export const TwoPlayers: Story = {
  render: (args) => (
    <PlayerRow>
      <PlayerPanel
        {...args}
        player={nina!}
        role="current"
        turnTimer={timer(45_000)}
        now={0}
        streak={<StreakTray streak={1} length={3} />}
      />
      <PlayerPanel {...args} player={bia!} role="next" />
    </PlayerRow>
  ),
};

/** A face-down defense and a rare card with 1 round left. The DOM has no defense id. */
export const FullHand: Story = {
  args: {
    player: one({ hand: [up("double"), down("reverse"), up("toll", 1)] }),
  },
};

export const EmptyHand: Story = { args: { player: one({ hand: [] }) } };

function MarksRow({ args, mark }: { args: Story["args"]; mark: Marks }) {
  return (
    <div className="flex items-start gap-10">
      <PlayerPanel
        {...args}
        layout="tv"
        maxWrongLetters={3}
        player={one({ hand: [up("double")] }, mark)}
      />
      <PlayerPanel
        {...args}
        layout="tv"
        maxWrongLetters={3}
        player={one({ name: "Nina", score: 17, roundPoints: 4 }, mark)}
        role="current"
        streak={<StreakTray streak={0} length={3} />}
      />
      <AdminColumn>
        <PlayerPanel
          {...args}
          layout="admin"
          maxWrongLetters={3}
          player={one({ hand: [up("double")] }, mark)}
        />
      </AdminColumn>
    </div>
  );
}

export const Cursed: Story = {
  render: (args) => <MarksRow args={args} mark={{ cursed: true }} />,
};

export const Blocked: Story = {
  render: (args) => <MarksRow args={args} mark={{ blocked: true }} />,
};

export const CursedAndBlocked: Story = {
  render: (args) => (
    <MarksRow args={args} mark={{ cursed: true, blocked: true }} />
  ),
};

export const Tolled: Story = {
  render: (args) => <MarksRow args={args} mark={{ tolled: true }} />,
};

export const CursedAndTolled: Story = {
  render: (args) => (
    <MarksRow args={args} mark={{ cursed: true, tolled: true }} />
  ),
};

export const BlockedAndTolled: Story = {
  render: (args) => (
    <MarksRow args={args} mark={{ blocked: true, tolled: true }} />
  ),
};

export const Pressured: Story = {
  render: (args) => <MarksRow args={args} mark={{ pressured: true }} />,
};

/** Three marks are smaller and closer. */
export const ThreeMarks: Story = {
  render: (args) => <MarksRow args={args} mark={threeMarks} />,
};

/** In the order Curse, Block, Toll, Pressure. */
export const AllMarks: Story = {
  render: (args) => <MarksRow args={args} mark={allMarks} />,
};

/** The Toll stays until the round ends; the Block keeps its red. */
export const OutTolled: Story = {
  render: (args) => (
    <div className="flex flex-col gap-5">
      {[{ tolled: true }, allMarks].map((mark, i) => (
        <div key={i} className="flex items-start gap-10">
          <PlayerPanel {...args} player={{ ...rui!, ...mark }} />
          <AdminColumn>
            <PlayerPanel
              {...args}
              layout="admin"
              player={{ ...rui!, ...mark }}
            />
          </AdminColumn>
        </div>
      ))}
    </div>
  ),
};

export const Out: Story = {
  render: (args) => (
    <div className="flex items-start gap-10">
      <PlayerPanel {...args} player={rui!} />
      <PlayerPanel
        {...args}
        player={one({ name: "Rui", out: true, wrongGuesses: 2 })}
      />
      <AdminColumn>
        <PlayerPanel {...args} layout="admin" player={rui!} />
      </AdminColumn>
    </div>
  ),
};

/** `count` panels say "Ausente", without counters, and nothing names a face-down card. */
async function looksAway(root: HTMLElement, count: number) {
  const words = within(root).getAllByText("Ausente");
  await expect(words).toHaveLength(count);
  for (const word of words) {
    const panel = word.closest<HTMLElement>(":has([data-hand])")!;
    await expect(within(panel).queryByLabelText(/restantes/)).toBeNull();
    for (const card of within(panel).queryAllByLabelText(/^Verso/))
      await expect(getComputedStyle(card).opacity).toBe("0.32");
  }
  await expect(root.innerHTML).not.toMatch(/shield|deflect|reverse/i);
  await expect(root.textContent).not.toMatch(/Escudo|Desvio|Reverso/);
}

const awayDavi = one({
  name: "Davi",
  score: 6,
  away: true,
  hand: [down(), down("deflect"), down("reverse")],
});
const awayPlayers = [
  { ...awayDavi, blocked: true },
  { ...awayDavi, out: true, hand: [] },
  { ...awayDavi, ...allMarks, name: "Maria Eduarda Albuquerque" },
];

/** player-away: beside out and blocked, with Block waiting, out too, and all marks by a long name. */
export const Away: Story = {
  render: (args) => (
    <div className="flex flex-col gap-5">
      <PlayerRow>
        {[bia!, rui!, davi!, awayDavi].map((player, i) => (
          <PlayerPanel key={i} {...args} player={player} />
        ))}
      </PlayerRow>
      <PlayerRow>
        {awayPlayers.map((player, i) => (
          <PlayerPanel key={i} {...args} player={player} />
        ))}
      </PlayerRow>
    </div>
  ),
  play: ({ canvasElement }) => looksAway(canvasElement, 4),
};

/** Across the room: two away beside the current player, a blocked one and one out. */
export const EightPlayersAway: Story = {
  render: (args) => (
    <PlayerRow>
      {eight.map((p, i) => (
        <PlayerPanel
          key={i}
          {...args}
          player={{ ...p, away: i === 1 || i === 4, out: i === 6 }}
          role={i === 2 ? "current" : undefined}
          turnTimer={timer(30_000)}
          now={0}
          streak={<StreakTray streak={2} length={3} />}
        />
      ))}
    </PlayerRow>
  ),
  play: ({ canvasElement }) => looksAway(canvasElement, 2),
};

/** The host's list, dense in a short window: the word by the name, the chair in the counters' place. */
export const AdminAway: Story = {
  globals: { viewport: { value: "1024x768", isRotated: false } },
  render: (args) => (
    <div className="flex items-start gap-10">
      {[false, true].map((dense) => (
        <AdminColumn key={String(dense)}>
          {[nina!, rui!, davi!, awayDavi, ...awayPlayers].map((player, i) => (
            <PlayerPanel
              key={i}
              {...args}
              layout="admin"
              dense={dense}
              player={player}
              role={i === 0 ? "current" : undefined}
              streak={<StreakTray streak={0} length={3} size="compact" />}
            />
          ))}
        </AdminColumn>
      ))}
    </div>
  ),
  play: ({ canvasElement }) => looksAway(canvasElement, 8),
};

type MarkCard = LeavingMark["card"];

/**
 * `stays` and `leaves` on Bia, in three panels as MarksRow draws them:
 * `leaves` starts its exit half a second after the story opens.
 */
function LeavingRow({
  args,
  stays,
  leaves,
  out = false,
}: {
  args: Story["args"];
  stays: Marks;
  leaves: MarkCard[];
  out?: boolean;
}) {
  const [start] = useState(
    () => Number(document.timeline.currentTime ?? 0) + 500,
  );
  const player = (overrides: Partial<Player>) => ({
    ...one({ out, ...overrides }, stays),
    leaving: leaves.map((card) => ({ card, start })),
  });
  return (
    <div className="flex items-start gap-10">
      <PlayerPanel
        {...args}
        layout="tv"
        maxWrongLetters={3}
        player={player({ hand: [up("double")] })}
      />
      {!out && (
        <PlayerPanel
          {...args}
          layout="tv"
          maxWrongLetters={3}
          player={player({ name: "Nina", score: 17, roundPoints: 4 })}
          role="current"
          streak={<StreakTray streak={0} length={3} />}
        />
      )}
      <AdminColumn>
        <PlayerPanel
          {...args}
          layout="admin"
          maxWrongLetters={3}
          player={player({ hand: [up("double")] })}
        />
      </AdminColumn>
    </div>
  );
}

/**
 * Each leaving mark is gone, and the `stays` marks are still labelled in every
 * panel. `tollSizes`: the Toll's size after, in each panel.
 */
const leavesAll =
  (stays: string[], panels: number, tollSizes?: number[]): Story["play"] =>
  async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll("[data-leaving]").length).toBe(
      panels,
    );
    await waitFor(
      () => expect(canvasElement.querySelector("[data-leaving]")).toBeNull(),
      { timeout: 3000 },
    );
    for (const label of stays)
      await expect(
        canvasElement.querySelectorAll(`[role="img"][aria-label="${label}"]`),
      ).toHaveLength(panels);
    if (!tollSizes) return;
    await waitFor(() =>
      expect(
        [
          ...canvasElement.querySelectorAll(
            `[role="img"][aria-label="Pedágio"] svg`,
          ),
        ].map((svg) => getComputedStyle(svg).width),
      ).toEqual(tollSizes.map((size) => `${size}px`)),
    );
  };

/** The Curse swells, shrinks away and its space closes: the name slides back. */
export const MarkLeaving: Story = {
  render: (args) => <LeavingRow args={args} stays={{}} leaves={["curse"]} />,
  play: leavesAll([], 3),
};

/** The Block leaves three marks: the other two grow to the normal size as its space closes. */
export const MarkLeavingFromThree: Story = {
  render: (args) => (
    <LeavingRow
      args={args}
      stays={{ cursed: true, tolled: true }}
      leaves={["block"]}
    />
  ),
  play: leavesAll(["Maldição", "Pedágio"], 3, [36, 46, 17]),
};

/** A player out of the round: the same exit, in the mark's grey. */
export const MarkLeavingOut: Story = {
  render: (args) => (
    <LeavingRow
      args={args}
      stays={{ tolled: true }}
      leaves={["pressure"]}
      out
    />
  ),
  play: leavesAll(["Pedágio"], 2),
};

const long = one({
  name: "Maria Eduarda Albuquerque",
  score: 128,
  roundPoints: 12,
  hand: [up("double")],
});

/** The name is cut with an ellipsis; the score never moves. */
export const LongName: Story = {
  render: (args) => (
    <div className="flex items-start gap-10">
      <PlayerPanel {...args} player={long} />
      <PlayerPanel
        {...args}
        player={long}
        role="current"
        streak={<StreakTray streak={0} length={3} />}
      />
      <AdminColumn>
        <PlayerPanel {...args} layout="admin" player={long} role="current" />
      </AdminColumn>
    </div>
  ),
};

/** One to four marks: the name is cut, nothing spills out of the panel. */
export const LongNameMarks: Story = {
  render: (args) => (
    <div className="flex flex-col gap-5">
      {[
        { pressured: true },
        { cursed: true, tolled: true },
        threeMarks,
        allMarks,
      ].map((mark, i) => (
        <div key={i} className="flex items-start gap-10">
          <PlayerPanel {...args} player={{ ...long, ...mark }} />
          <PlayerPanel
            {...args}
            player={{ ...long, ...mark }}
            role="current"
            streak={<StreakTray streak={0} length={3} />}
          />
          <AdminColumn>
            <PlayerPanel
              {...args}
              layout="admin"
              player={{ ...long, ...mark }}
              role="current"
            />
          </AdminColumn>
        </div>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    await document.fonts.ready;
    const names = canvas.getAllByText(long.name);
    await expect(names).toHaveLength(12);
    for (const name of names) {
      const header = name.closest<HTMLElement>(".justify-between")!;
      const score = header.lastElementChild!.getBoundingClientRect();
      const box = header.getBoundingClientRect();
      await expect(header.scrollWidth).toBeLessThanOrEqual(header.clientWidth);
      await expect(name.getBoundingClientRect().width).toBeGreaterThan(0);
      await expect(name.getBoundingClientRect().right).toBeLessThanOrEqual(
        score.left,
      );
      await expect(score.right).toBeLessThanOrEqual(box.right + 0.5);
    }
  },
};

/** No wrong-letter limit: the counter is gone on both layouts. */
export const NoLetterLimit: Story = {
  args: { maxWrongLetters: null },
  render: (args) => (
    <div className="flex items-start gap-10">
      <PlayerPanel {...args} />
      <PlayerPanel
        {...args}
        player={nina!}
        role="current"
        streak={<StreakTray streak={1} length={3} />}
      />
      <AdminColumn>
        <PlayerPanel {...args} layout="admin" />
      </AdminColumn>
    </div>
  ),
};

/** At 40 s, at 9 s (red, with the disc) and paused. */
export const CurrentTimer: Story = {
  render: (args) => (
    <div className="flex items-start gap-10">
      {[timer(40_000), timer(9_000), timer(40_000, true)].map((t, i) => (
        <PlayerPanel
          key={i}
          {...args}
          player={nina!}
          role="current"
          turnTimer={t}
          now={0}
          streak={<StreakTray streak={1} length={3} />}
        />
      ))}
    </div>
  ),
};

/** With the shop on there is no streak tray. */
export const ShopOn: Story = {
  args: { player: nina!, role: "current", turnTimer: timer(45_000), now: 0 },
};

export const AdminNotes: Story = {
  args: { layout: "admin" },
  render: (args) => (
    <AdminColumn>
      <PlayerPanel {...args} player={bia!} note="Pulou" />
      <PlayerPanel {...args} player={leo!} note="Comprou, −2" />
      <PlayerPanel
        {...args}
        player={nina!}
        role="current"
        note="Compra agora"
      />
    </AdminColumn>
  ),
};

/** host-panel's "Ataque esperando a defesa": Davi chooses a defense. */
export const AdminAnswering: Story = {
  args: { layout: "admin" },
  render: (args) => (
    <AdminColumn>
      <PlayerPanel {...args} player={nina!} role="current" />
      <PlayerPanel {...args} player={davi!} answering />
    </AdminColumn>
  ),
};

/** host-panel-cut-in-judging: Davi guesses during Nina's turn. */
export const AdminGuessing: Story = {
  args: { layout: "admin" },
  render: (args) => (
    <AdminColumn>
      <PlayerPanel {...args} player={nina!} role="current" note="Em pausa" />
      <PlayerPanel {...args} player={davi!} note="Chuta agora" guessing />
      <PlayerPanel {...args} player={bia!} />
    </AdminColumn>
  ),
};

/** Eight rows scroll inside a short column. */
export const AdminEightPlayers: Story = {
  args: { layout: "admin" },
  render: (args) => (
    <AdminColumn className="h-[600px] w-[300px] overflow-y-auto">
      {eight.map((p, i) => (
        <PlayerPanel
          key={i}
          {...args}
          player={p}
          role={i === 2 ? "current" : i === 3 ? "next" : undefined}
          streak={<StreakTray streak={1} length={3} size="compact" />}
        />
      ))}
    </AdminColumn>
  ),
};

/** The widest a row gets: a long name, a full hand with a rare card, all marks, the longest streak. */
const full = one(
  {
    name: "Maria Eduarda Albuquerque",
    score: 117,
    roundPoints: 12,
    hand: [up("toll", 2), up("x-ray"), down()],
  },
  allMarks,
);

/** The admin's column at its narrowest and its widest. */
function AdminWidths({ args, dense }: { args: Story["args"]; dense: boolean }) {
  const rows = [
    { player: full, role: "current" },
    { player: full, role: "next" },
    {
      player: {
        ...full,
        cursed: false,
        blocked: false,
        tolled: false,
        pressured: false,
      },
      answering: true,
    },
    {
      player: { ...full, name: "Ana Luísa" },
      note: "Chuta agora",
      guessing: true,
    },
    { player: rui! },
    { player: bia!, role: "next" },
    { player: leo!, role: "current" },
  ] as const;
  return (
    <div className="flex items-start gap-10">
      {["w-[264px]", "w-[300px]"].map((width) => (
        <AdminColumn key={width} className={width}>
          {rows.map((row, i) => (
            <PlayerPanel
              key={i}
              {...args}
              layout="admin"
              maxWrongLetters={3}
              dense={dense}
              {...row}
              streak={
                <StreakTray streak={2} length={i < 2 ? 5 : 3} size="compact" />
              }
            />
          ))}
        </AdminColumn>
      ))}
    </div>
  );
}

/** Nothing in a row spills out, and each row is `height` px. */
const rowsFit =
  (height: number): Story["play"] =>
  async ({ canvasElement }) => {
    await document.fonts.ready;
    const rows = [...canvasElement.querySelectorAll("[data-hand]")].map(
      (hand) => hand.parentElement!.parentElement!,
    );
    await expect(rows).toHaveLength(14);
    for (const row of rows) {
      await expect(row.offsetHeight).toBe(height);
      await expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth);
    }
  };

/** The note gives way first, then the name is cut; a streak of five takes two lines at 264 px. */
export const AdminLongest: Story = {
  render: (args) => <AdminWidths args={args} dense={false} />,
  globals: { viewport: { value: "1440x900", isRotated: false } },
  play: rowsFit(88),
};

/** Seven or more players in a window up to 860 px high. */
export const AdminDense: Story = {
  render: (args) => <AdminWidths args={args} dense />,
  globals: { viewport: { value: "1024x768", isRotated: false } },
  play: rowsFit(74),
};

/** The same rows in a taller window. */
export const AdminDenseTallWindow: Story = {
  ...AdminDense,
  globals: { viewport: { value: "1440x900", isRotated: false } },
  play: rowsFit(88),
};

/** A played Double left the hand: only the held cards show. */
export const AdminDoubleWaiting: Story = {
  args: {
    layout: "admin",
    role: "current",
    player: {
      ...one({ name: "Nina", hand: [up("x-ray"), down(), up("block")] }),
      waitingDouble: { slot: 1, times: 2 },
    },
  },
  decorators: (Story) => (
    <AdminColumn>
      <Story />
    </AdminColumn>
  ),
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const cards = within(
      canvasElement.querySelector<HTMLElement>("[data-hand]")!,
    ).getAllByRole("button");
    await expect(cards.map((c) => c.getAttribute("aria-label"))).toEqual([
      "Raio-X",
      "Verso da carta de defesa",
      "Bloqueio",
    ]);
    await expect(canvas.queryByText("×2")).toBeNull();
    for (const card of cards) await userEvent.click(card);
    const { calls } = (args.onCardClick as ReturnType<typeof fn>).mock;
    await expect(calls.map(([place]) => place)).toEqual([0, 1, 2]);
  },
};

// ---------- The plate slides

/** tv-round's row with the plate going to `to`, set off as it mounts unless `held`. */
function SlidingRow({
  args,
  from,
  to,
  held = false,
  away,
}: {
  args: Story["args"];
  from: string | null;
  to: string;
  held?: boolean;
  /** Who just went away. */
  away?: string;
}) {
  const [start] = useState(() => (held ? null : timelineNow()));
  const slide: TurnSlide = {
    from,
    to,
    start,
    bar: from === null ? null : 0.4,
    seconds: null,
    chained: false,
  };
  const current = drawnCurrent(to, slide);
  const players = [bia!, leo!, nina!, davi!, rui!].map((p) => ({
    ...p,
    away: p.id === away,
  }));
  return (
    <PlayerRow
      ids={players.map((p) => p.id)}
      slide={slide}
      plate={<PlayerPlate turnTimer={timer(60_000)} now={0} slide={slide} />}
    >
      {players.map((player) => (
        <PlayerPanel
          key={player.id}
          {...args}
          layout="tv"
          maxWrongLetters={3}
          player={player}
          role={player.id === current ? "current" : undefined}
          plated
          swap={
            start !== null && (player.id === from || player.id === to)
              ? { slide, was: player.id === from ? "current" : undefined }
              : undefined
          }
        />
      ))}
    </PlayerRow>
  );
}

/** Stops every motion of the slide at `ms` from its start. */
const stopAt = (root: HTMLElement, ms: number) => {
  for (const a of root.getAnimations({ subtree: true }))
    if (!(a instanceof CSSAnimation) && !(a instanceof CSSTransition)) {
      a.pause();
      a.currentTime = ms;
    }
};
const plateOf = (root: HTMLElement) =>
  root.querySelector<HTMLElement>('[data-part="plate"]')!;
const panels = (root: HTMLElement) =>
  [...root.querySelector('[data-part="players"]')!.children].slice(
    0,
    5,
  ) as HTMLElement[];
const translateOf = (el: HTMLElement) =>
  getComputedStyle(el)
    .translate.split(" ")
    .map((v) => parseFloat(v) || 0);

/** Halfway from Nina to Davi: the plate under every name, each panel on its stone. */
export const PlateMidSlide: Story = {
  render: (args) => <SlidingRow args={args} from="nina" to="davi" />,
  play: async ({ canvasElement: root }) => {
    // Early on, Nina's old big look still shows over the plate and the stones.
    stopAt(root, 40);
    const copy = panels(root)[2]!.querySelector<HTMLElement>(
      ":scope > [data-copy]",
    )!;
    const name = within(copy).getByText("Nina");
    const box = name.getBoundingClientRect();
    // An inert copy takes no clicks, so the point skips it: only for the check.
    copy.inert = false;
    const hit = document.elementFromPoint(
      box.left + box.width / 2,
      box.top + box.height / 2,
    );
    copy.inert = true;
    await expect(hit?.closest("[data-copy]")).toBe(copy);
    stopAt(root, (SLIDE.go * 1000) / 2);
    await expect(translateOf(plateOf(root))[0]).toBeCloseTo(-160, 0);
    const [, , ninaPanel, daviPanel] = panels(root);
    await expect(parseFloat(getComputedStyle(daviPanel!).width)).toBeCloseTo(
      380,
      0,
    );
    await expect(parseFloat(getComputedStyle(ninaPanel!).width)).toBeCloseTo(
      380,
      0,
    );
    await expect(root.querySelectorAll("[data-stone]")).toHaveLength(5);
    // The wood, the light and the bar are the plate's only.
    await expect(root.querySelectorAll(".idle-light")).toHaveLength(1);
    await expect(plateOf(root).querySelector(".idle-light")).not.toBeNull();
    await expect(within(plateOf(root)).getByRole("progressbar")).toBeVisible();
  },
};

/** Nina went away on her turn: her old look, with its counters, fades out over the away one. */
export const AwayMidSlide: Story = {
  render: (args) => (
    <SlidingRow args={args} from="nina" to="davi" away="nina" />
  ),
  play: async ({ canvasElement: root }) => {
    stopAt(root, 40);
    const ninaPanel = panels(root)[2]!;
    const copy = ninaPanel.querySelector<HTMLElement>(":scope > [data-copy]")!;
    await expect(within(copy).queryByText("Ausente")).toBeNull();
    await expect(within(ninaPanel).getAllByText("Ausente")).toHaveLength(1);
  },
};

/** Held for a scene: Nina still on the plate, which waits at her place. */
export const HeldSlide: Story = {
  render: (args) => <SlidingRow args={args} from="nina" to="davi" held />,
  play: async ({ canvasElement: root }) => {
    const [, , ninaPanel] = panels(root);
    await expect(getComputedStyle(ninaPanel!).width).toBe("440px");
    await expect(translateOf(plateOf(root))[0]).toBe(-320);
    await expect(
      plateOf(root)
        .getAnimations()
        .every((a) => a.playState === "paused"),
    ).toBe(true);
  },
};

/** A new round: the plate falls onto Bia from 250 px up, as every panel starts small. */
export const Fall: Story = {
  render: (args) => <SlidingRow args={args} from={null} to="bia" />,
  play: async ({ canvasElement: root }) => {
    stopAt(root, 0);
    await expect(translateOf(plateOf(root))).toEqual([0, -SLIDE.fallFrom]);
    for (const panel of panels(root))
      await expect(getComputedStyle(panel).width).toBe("320px");
  },
};
