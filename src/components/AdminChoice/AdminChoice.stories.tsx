import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import type {
  Attack,
  CardId,
  HeldCard,
  Player,
  PublicTimer,
  ShopOption,
  TimerKind,
} from "../../engine/types";
import { publicView } from "../../engine/view";
import { makePlayer, makeState } from "../../fixtures";
import {
  AdminCountdown,
  type AdminCountdownProps,
  AdminDiscard,
  type AdminDiscardProps,
  AdminShop,
  type AdminShopProps,
} from "./AdminChoice";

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

const up = (card: CardId): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft: null,
});
const down = (card: CardId): HeldCard => ({
  card,
  faceUp: false,
  roundsLeft: null,
});

const spies = {
  onDefend: fn(),
  onLetThrough: fn(),
  onOpenAttack: fn(),
  onChoose: fn(),
  onDiscard: fn(),
  onBack: fn(),
  onSkip: fn(),
  onDiscardIncoming: fn(),
  onOpenCard: fn(),
};

/** The players as the panel sees them, so a face-down defense is masked. */
function players(overrides: Partial<Record<string, Partial<Player>>>) {
  const ids = ["nina", "davi", "bia"];
  const names: Record<string, string> = {
    nina: "Nina",
    davi: "Davi",
    bia: "Bia",
  };
  return publicView(
    makeState({
      players: ids.map((id) =>
        makePlayer(id, { name: names[id], ...overrides[id] }),
      ),
    }),
  ).players;
}

interface CountdownSetup {
  attack?: Partial<Attack>;
  hand?: HeldCard[];
  holder?: string;
  playable?: CardId[];
  left?: number;
  /** The target's defenses are still turning up. */
  held?: boolean;
  locked?: boolean;
  onResume?: () => void;
  names?: Partial<Record<string, string>>;
}

function countdown({
  attack,
  hand = [up("reverse")],
  holder = "davi",
  playable,
  left = 4,
  held,
  locked,
  onResume,
  names = {},
}: CountdownSetup = {}): AdminCountdownProps {
  const all = players({
    nina: { name: names.nina ?? "Nina" },
    davi: { name: names.davi ?? "Davi" },
    [holder]: { hand, ...(names[holder] && { name: names[holder] }) },
  });
  return {
    attack: {
      card: "block",
      from: "nina",
      target: "davi",
      chain: [],
      ...attack,
    },
    players: all,
    countdown: {
      ...timer(left, 5, "reaction", locked),
      // The seconds count once the wait is over.
      ...(held && { heldUntil: 1000, endsAt: (left + 1) * 1000 }),
    },
    turnTimer: timer(45, 60, "turn", true),
    now,
    playable: playable ?? hand.map((h) => h.card),
    locked,
    onDefend: spies.onDefend,
    onLetThrough: spies.onLetThrough,
    onOpenAttack: spies.onOpenAttack,
    onResume,
  };
}

const prices: Record<ShopOption, number> = {
  defense: 2,
  common: 2,
  uncommon: 4,
  rare: 7,
};

function shop(
  player: Partial<Player>,
  more: Partial<AdminShopProps> = {},
): AdminShopProps {
  const [buyer] = players({ nina: player });
  return {
    player: buyer!,
    prices,
    option: null,
    timer: timer(12, 15, "shop"),
    now,
    nextRound: 4,
    onChoose: spies.onChoose,
    onDiscard: spies.onDiscard,
    onBack: spies.onBack,
    onSkip: spies.onSkip,
    ...more,
  };
}

function discard(
  hand: HeldCard[],
  card: HeldCard,
  more: Partial<AdminDiscardProps> = {},
): AdminDiscardProps {
  // The waiting card goes through the same mask as the hand.
  const [player] = players({ nina: { hand: [...hand, card] } });
  return {
    playerName: "Nina",
    card: player!.hand.at(-1)!,
    source: "streak",
    hand: player!.hand.slice(0, -1),
    onDiscard: spies.onDiscardIncoming,
    onOpenCard: spies.onOpenCard,
    ...more,
  };
}

const meta = {
  title: "Components/AdminChoice",
  parameters: { layout: "fullscreen" },
  decorators: [
    // The admin's center.
    (Story, { parameters }) => (
      <div
        className="texture-stone"
        style={{ width: (parameters.boxWidth as number | undefined) ?? 900 }}
      >
        <Story />
      </div>
    ),
  ],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** "Ataque esperando a defesa". */
export const CountdownOneDefense: Story = {
  render: () => <AdminCountdown {...countdown()} />,
};

/** The host paused the game: every option is off, and Continuar resumes. */
export const CountdownTwoDefenses: Story = {
  render: () => (
    <AdminCountdown
      {...countdown({
        hand: [up("shield"), up("capture")],
        locked: true,
        onResume: fn(),
      })}
    />
  ),
};

/** The hard case: three face-up defenses and Deixar passar. */
export const CountdownThreeDefenses: Story = {
  render: () => (
    <AdminCountdown
      {...countdown({
        hand: [up("shield"), up("deflect"), up("capture")],
        playable: ["shield", "capture"],
      })}
    />
  ),
};

/** The first is up, the others wait in their places. Nothing answers yet. */
export const CountdownRevealing: Story = {
  render: () => (
    <AdminCountdown
      {...countdown({
        hand: [up("shield"), down("reverse"), down("capture")],
        playable: [],
        left: 5,
        held: true,
      })}
    />
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement).not.toHaveTextContent(/Reverso|Captura/);
    for (const name of [/^Usar Escudo/, /^Deixar passar/])
      await expect(
        within(canvasElement).getByRole("button", { name }),
      ).toBeDisabled();
  },
};

/** At zero only the ring changes: the host still decides. */
export const CountdownAtZero: Story = {
  render: () => <AdminCountdown {...countdown({ left: 0 })} />,
};

export const CountdownChained: Story = {
  render: () => (
    <AdminCountdown
      {...countdown({
        attack: {
          target: "nina",
          chain: [{ by: "davi", defense: "reverse", to: "nina" }],
        },
        holder: "nina",
        hand: [up("shield")],
      })}
    />
  ),
};

/** Only Reverse is drawn: Double isn't a defense and the face-down card stays hidden. */
export const CountdownFaceDownHidden: Story = {
  render: () => (
    <AdminCountdown
      {...countdown({ hand: [up("reverse"), up("double"), down("shield")] })}
    />
  ),
};

/** "Rodada de compras". */
export const ShopOptions: Story = {
  render: () => (
    <AdminShop {...shop({ score: 17, hand: [up("block"), up("double")] })} />
  ),
};

export const ShopCantAfford: Story = {
  render: () => <AdminShop {...shop({ name: "Davi", score: 6 })} />,
};

export const ShopOnePoint: Story = {
  render: () => <AdminShop {...shop({ score: 1 })} />,
};

/** Decision 4: still the buyer's turn, with only Pular to press. */
export const ShopNothingAffordable: Story = {
  render: () => <AdminShop {...shop({ score: 1 }, { timer: null })} />,
};

/** "Compra com a mão cheia". */
export const ShopFullHandChosen: Story = {
  render: () => (
    <AdminShop
      {...shop(
        { score: 17, hand: [up("block"), up("x-ray"), down("reverse")] },
        { option: "uncommon", timer: timer(9, 15, "shop") },
      )}
    />
  ),
};

export const ShopLocked: Story = {
  render: () => (
    <AdminShop
      {...shop(
        { score: 17, hand: [up("block"), up("x-ray"), down("reverse")] },
        { option: "uncommon", locked: true },
      )}
    />
  ),
};

export const Discard: Story = {
  render: () => (
    <AdminDiscard
      {...discard([up("block"), up("double"), up("shield")], up("x-ray"))}
    />
  ),
};

/** No defense id reaches the DOM: the new card reads "Defesa". */
export const DiscardFaceDownIncoming: Story = {
  render: () => (
    <AdminDiscard
      {...discard(
        [up("block"), up("double"), down("capture")],
        down("deflect"),
      )}
    />
  ),
  play: async ({ canvasElement }) => {
    const html = canvasElement.innerHTML.toLowerCase();
    for (const word of ["desvio", "captura", "deflect", "capture"])
      await expect(html).not.toContain(word);
  },
};

export const LongName: Story = {
  render: () => {
    const name = "Maria Eduarda Albuquerque";
    return (
      <div className="flex flex-col gap-16">
        <AdminCountdown {...countdown({ names: { nina: name, davi: name } })} />
        <AdminShop
          {...shop({ name, score: 17, hand: [up("block"), up("double")] })}
        />
        <AdminDiscard
          {...discard([up("block"), up("double"), up("shield")], up("x-ray"), {
            playerName: name,
            source: "lastPlace",
          })}
        />
      </div>
    );
  },
};

export const Clicks: Story = {
  render: () => (
    <div className="flex flex-col gap-16">
      <AdminCountdown
        {...countdown({
          hand: [up("shield"), up("capture")],
          playable: ["shield"],
        })}
      />
      <AdminShop {...shop({ score: 6 })} />
      <AdminShop
        {...shop(
          { score: 17, hand: [up("block"), up("x-ray"), down("reverse")] },
          { option: "uncommon" },
        )}
      />
      <AdminDiscard
        {...discard([up("block"), up("double"), up("shield")], up("x-ray"))}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    Object.values(spies).forEach((spy) => spy.mockClear());
    const canvas = within(canvasElement);
    const press = (name: RegExp, index = 0) =>
      userEvent.click(canvas.getAllByRole("button", { name })[index]!);

    await press(/Usar Escudo/);
    await expect(spies.onDefend).toHaveBeenCalledExactlyOnceWith("shield");
    // Capture isn't playable now: pointer-events would refuse it, so check the attribute.
    await expect(
      canvas.getByRole("button", { name: /Usar Captura/ }),
    ).toBeDisabled();
    await press(/Deixar passar/);
    await expect(spies.onLetThrough).toHaveBeenCalledOnce();

    await press(/Comum/);
    await expect(spies.onChoose).toHaveBeenCalledExactlyOnceWith("common");
    await expect(canvas.getByRole("button", { name: /^Rara/ })).toBeDisabled();
    await press(/Pular/);
    await expect(spies.onSkip).toHaveBeenCalledOnce();

    await press(/Sai Raio-X/);
    await expect(spies.onDiscard).toHaveBeenCalledExactlyOnceWith(1);
    await press(/Voltar/);
    await expect(spies.onBack).toHaveBeenCalledOnce();

    await press(/Sai Dobro/);
    await expect(spies.onDiscardIncoming).toHaveBeenCalledExactlyOnceWith(1);
    await press(/Recusar a carta nova/);
    await expect(spies.onDiscardIncoming).toHaveBeenLastCalledWith("new");
    await expect(spies.onDiscardIncoming).toHaveBeenCalledTimes(2);
    // The admin binds none of these keys, so no chip and no shortcut.
    await expect(canvasElement.querySelector("[aria-keyshortcuts]")).toBeNull();
  },
};

const name = "Maria Eduarda Albuquerque";
const fullHand = [up("block"), up("remove-3-letters"), down("reverse")];

const longCountdown = () => (
  <AdminCountdown
    {...countdown({
      hand: [up("shield"), up("deflect"), up("capture")],
      names: { nina: name, davi: name },
      locked: true,
      onResume: fn(),
    })}
  />
);
export const Countdown640: Story = {
  render: longCountdown,
  parameters: { boxWidth: 640 },
};
export const Countdown460: Story = {
  render: longCountdown,
  parameters: { boxWidth: 460 },
};

const longShop = () => (
  <AdminShop {...shop({ name, score: 17, hand: fullHand })} />
);
export const Shop640: Story = {
  render: longShop,
  parameters: { boxWidth: 640 },
};
export const Shop460: Story = {
  render: longShop,
  parameters: { boxWidth: 460 },
};

const longShopDiscard = () => (
  <AdminShop
    {...shop({ name, score: 17, hand: fullHand }, { option: "uncommon" })}
  />
);
export const ShopFullHand640: Story = {
  render: longShopDiscard,
  parameters: { boxWidth: 640 },
};
export const ShopFullHand460: Story = {
  render: longShopDiscard,
  parameters: { boxWidth: 460 },
};

const longDiscard = () => (
  <AdminDiscard
    {...discard(fullHand, up("remove-1-letter"), {
      playerName: name,
      source: "lastPlace",
      locked: true,
      onResume: fn(),
    })}
  />
);
export const Discard640: Story = {
  render: longDiscard,
  parameters: { boxWidth: 640 },
};
export const Discard460: Story = {
  render: longDiscard,
  parameters: { boxWidth: 460 },
};
