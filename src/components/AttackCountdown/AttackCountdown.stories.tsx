import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import { publicView } from "../../engine/view";
import type {
  Attack,
  CardId,
  HeldCard,
  PublicTimer,
  TimerKind,
} from "../../engine/types";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { AttackCountdown, type AttackCountdownProps } from "./AttackCountdown";

const now = 0;

/** A timer of `total` seconds with `left` to go, read at `now = 0`. */
function timer(
  left: number,
  total: number,
  kind: TimerKind,
  paused = false,
): PublicTimer {
  return {
    id: kind,
    kind,
    owner: null,
    durationMs: total * 1000,
    endsAt: paused ? null : left * 1000,
    remainingMs: left * 1000,
  };
}

const up = (card: CardId, roundsLeft: number | null = null): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft,
});
const down = (card: CardId): HeldCard => ({
  card,
  faceUp: false,
  roundsLeft: null,
});

const defaultNames = { nina: "Nina", davi: "Davi", bia: "Bia" };

interface Setup {
  attack?: Partial<Attack>;
  hands?: Partial<Record<"nina" | "davi" | "bia", HeldCard[]>>;
  names?: Partial<Record<"nina" | "davi" | "bia", string>>;
  word?: string;
  revealed?: number[];
  left?: number;
  paused?: boolean;
  /** The target's defenses are still turning up. */
  held?: boolean;
}

/** Props from the engine's own public view, so the masking is real. */
function setup({
  attack,
  hands = {},
  names = {},
  word = "abacaxi",
  revealed = [0, 3],
  left = 3,
  paused = false,
  held = false,
}: Setup = {}): AttackCountdownProps {
  const ids = ["nina", "davi", "bia"] as const;
  const view = publicView(
    makeState({
      players: ids.map((id) =>
        makePlayer(id, {
          name: names[id] ?? defaultNames[id],
          hand: hands[id] ?? [],
        }),
      ),
      round: makeRound({ word, revealed, prizePosition: 5 }),
    }),
  );
  return {
    attack: {
      card: "block",
      from: "nina",
      target: "davi",
      chain: [],
      ...attack,
    },
    players: view.players,
    countdown: {
      ...timer(left, 5, "reaction", paused),
      // The seconds count once the wait is over.
      ...(held && { heldUntil: 1000, endsAt: (left + 1) * 1000 }),
    },
    // The turn timer always waits while a defense is chosen.
    turnTimer: timer(45, 60, "turn", true),
    now,
    tiles: view.tiles,
    prizePosition: view.prizePosition,
  };
}

const meta = {
  title: "Components/AttackCountdown",
  component: AttackCountdown,
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <div className="h-[1080px] w-[1920px] texture-stone">
        <Story />
      </div>
    ),
  ],
  args: setup({ hands: { davi: [up("reverse")] } }),
} satisfies Meta<typeof AttackCountdown>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The main board of `tv-attack`. */
export const OneDefense: Story = {};

export const TwoDefenses: Story = {
  args: setup({ hands: { davi: [up("shield"), up("deflect")] }, left: 4 }),
};

/** "Alvo com três defesas". */
export const ThreeDefenses: Story = {
  args: setup({
    hands: { davi: [up("shield"), up("deflect"), up("capture")] },
    left: 4,
  }),
};

/** The first is up, the others wait: no ring, and nobody is asked yet. */
export const Revealing: Story = {
  args: setup({
    hands: { davi: [up("shield"), down("reverse"), down("capture")] },
    left: 5,
    held: true,
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("timer")).toBeNull();
    await expect(canvas.queryByText("vai se defender?")).toBeNull();
    await expect(canvas.getByText("Escudo")).toBeVisible();
    await expect(canvasElement).not.toHaveTextContent(/Reverso|Captura/);
  },
};

/** One hidden card, drawn large. */
export const RevealingOne: Story = {
  args: setup({ hands: { davi: [down("shield")] }, left: 5, held: true }),
};

/** The attack waits for the host. */
export const Zero: Story = {
  args: setup({ hands: { davi: [up("reverse")] }, left: 0 }),
};

export const Paused: Story = {
  args: setup({ hands: { davi: [up("reverse")] }, paused: true }),
};

/** "Reverso: o ataque volta". */
export const ChainedReverse: Story = {
  args: setup({
    attack: {
      target: "nina",
      chain: [{ by: "davi", defense: "reverse", to: "nina" }],
    },
    hands: { nina: [up("shield")] },
    left: 5,
  }),
};

export const ChainedDeflect: Story = {
  args: setup({
    attack: {
      target: "bia",
      chain: [{ by: "davi", defense: "deflect", to: "bia" }],
    },
    hands: { bia: [up("capture")] },
    left: 5,
  }),
};

/** cards.md: Reverse after Deflect goes back to the deflector. */
export const ReverseAfterDeflect: Story = {
  args: setup({
    attack: {
      chain: [
        { by: "davi", defense: "deflect", to: "bia" },
        { by: "bia", defense: "reverse", to: "davi" },
      ],
    },
    hands: { davi: [up("shield")] },
    left: 5,
  }),
};

export const RareAttack: Story = {
  args: setup({
    attack: { card: "toll" },
    hands: { davi: [up("capture")] },
  }),
};

/** Only Reverse shows: not Double, and nothing of Bia's face-down defense. */
export const TargetHoldsOtherCards: Story = {
  args: setup({
    hands: { davi: [up("reverse"), up("double")], bia: [down("shield")] },
  }),
};

export const LongNamesAndPhrase: Story = {
  args: setup({
    hands: { davi: [up("reverse")] },
    names: {
      nina: "Maria Eduarda Albuquerque",
      davi: "Ana Beatriz Figueiredo",
    },
    word: "pão de queijo com café",
    revealed: [0, 4],
  }),
};

/** Single screen: Capture can't be played now, so it dims. */
export const NotPlayable: Story = {
  args: {
    ...setup({ hands: { davi: [up("shield"), up("capture")] } }),
    playable: ["shield"],
  },
};

export const Clickable: Story = {
  args: {
    ...setup({ hands: { davi: [up("shield"), up("capture")] } }),
    onOpenAttack: fn(),
    onOpenDefense: fn(),
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Bloqueio" }));
    await userEvent.click(canvas.getByRole("button", { name: "Captura" }));
    await expect(args.onOpenAttack).toHaveBeenCalledOnce();
    await expect(args.onOpenDefense).toHaveBeenCalledWith(1);
  },
};
