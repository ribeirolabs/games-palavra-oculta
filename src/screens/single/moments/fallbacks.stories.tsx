import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import {
  expect,
  fireEvent,
  fn,
  userEvent,
  waitFor,
  within,
} from "storybook/test";

import type {
  CardId,
  GameState,
  HeldCard,
  Player,
  Timer,
} from "../../../engine/types";
import { defenses } from "../../../engine/deck";
import { singleView } from "../../../engine/view";
import type { Dispatch } from "../../../storage/useGame";
import { makePlayer, makeState } from "../../../fixtures";
import { t } from "../../../i18n";
import type { Moment } from "../../moment";
import afterMiss from "./afterMiss";
import cardDetails from "./cardDetails";
import incomingCard from "./incomingCard";
import menu from "./menu";
import podium from "./podium";
import shop from "./shop";

interface ShowProps {
  /** In file order, as `SingleScreen` renders them. */
  moments: Moment[];
  state: GameState;
  dispatch: Dispatch;
}

/** Renders the moments over the state; a running countdown starts its `remainingMs` when the story opens. */
function Show({ moments, state, dispatch }: ShowProps) {
  const [start] = useState(Date.now);
  const view = singleView(state);
  const { countdown } = view;
  const shown = {
    ...view,
    countdown:
      countdown?.endsAt != null
        ? { ...countdown, endsAt: start + countdown.remainingMs }
        : countdown,
  };
  return moments.map((M, i) => (
    <M
      key={i}
      view={shown}
      dispatch={dispatch}
      panel={null}
      setPanel={() => {}}
    />
  ));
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

const names = ["Nina", "Leo", "Bia", "Davi", "Rui", "Ana", "Caio", "Lia"];
const players = (count: number, nina?: Partial<Player>, scores?: number[]) =>
  names.slice(0, count).map((name, i) =>
    makePlayer(name.toLowerCase(), {
      name,
      score: scores?.[i] ?? 0,
      ...(i === 0 ? nina : {}),
    }),
  );

function countdown(kind: Timer["kind"], left: number, total: number): Timer {
  return {
    id: "t1",
    kind,
    owner: null,
    durationMs: total * 1000,
    endsAt: 0,
    remainingMs: left * 1000,
  };
}

const turn = { player: "nina", lettersCalled: 0, guesses: 0, cardsPlayed: 0 };

const missed = (overrides?: Partial<GameState>) =>
  makeState({
    players: players(3, { hand: [up("second-chance")] }),
    turn,
    phase: {
      kind: "afterMiss",
      player: "nina",
      cards: ["second-chance"],
      missed: "B",
    },
    countdown: countdown("afterMiss", 4, 5),
    pauseReasons: ["afterMiss"],
    ...overrides,
  });

const shopping = (hand: HeldCard[]) =>
  makeState({
    settings: { ...makeState().settings, shop: true },
    players: players(3, { score: 7, hand }),
    roundNumber: 2,
    turn: null,
    phase: {
      kind: "shop",
      order: ["nina", "leo", "bia"],
      index: 0,
      option: null,
    },
    countdown: countdown("shop", 12, 15),
  });

const menuOpen = (count: number, overrides?: Partial<GameState>) =>
  makeState({
    players: players(count),
    turn,
    pauseReasons: ["menu"],
    ...overrides,
  });

const ended = (scores: number[]) =>
  makeState({
    players: players(scores.length, {}, scores),
    turn: null,
    phase: { kind: "podium", winners: [] },
  });

const meta = {
  title: "Screens/Single/Fallbacks",
  component: Show,
  parameters: { layout: "fullscreen" },
  args: { moments: [], state: makeState(), dispatch: fn() },
} satisfies Meta<typeof Show>;

export default meta;
type Story = StoryObj<typeof meta>;

const sent = (type: string, extra?: object) =>
  expect.objectContaining({ type, ...extra });

/**
 * Presses Escape until the moment answers. A built Storybook starts `play` just
 * before React adds the key listener, so a press right away can get lost.
 */
const pressEscape = (dispatch: Dispatch) =>
  waitFor(async () => {
    await userEvent.keyboard("{Escape}");
    await expect(dispatch).toHaveBeenCalled();
  });

export const AfterMissSecondChance: Story = {
  args: { moments: [afterMiss], state: missed() },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /Não usar/ }));
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).toHaveBeenCalledTimes(2);
    await expect(args.dispatch).toHaveBeenNthCalledWith(
      2,
      sent("declineAfterMiss"),
    );
  },
};

export const AfterMissBoth: Story = {
  args: {
    moments: [afterMiss],
    state: missed({
      players: players(3, {
        hand: [up("second-chance"), up("banned-letter")],
      }),
      phase: {
        kind: "afterMiss",
        player: "nina",
        cards: ["second-chance", "banned-letter"],
        missed: "B",
      },
    }),
  },
};

export const AfterMissGuess: Story = {
  args: {
    moments: [afterMiss],
    state: missed({
      phase: { kind: "afterMiss", player: "nina", cards: ["second-chance"] },
    }),
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText("Nina errou o chute"),
    ).toBeVisible();
  },
};

export const AfterMissUnderDetails: Story = {
  args: {
    moments: [afterMiss, cardDetails],
    state: missed({
      cardDetails: { owner: "nina", index: 0 },
      pauseReasons: ["afterMiss", "cardDetails"],
    }),
  },
  play: async ({ args }) => {
    await pressEscape(args.dispatch);
    await expect(args.dispatch).toHaveBeenCalledOnce();
    await expect(args.dispatch).toHaveBeenCalledWith(sent("closeCardDetails"));
  },
};

const incoming = (hand: HeldCard[], cards: CardId[]) =>
  makeState({
    players: players(3, { hand }),
    turn,
    pendingCards: cards.map((card, i) => ({
      id: 7 + i,
      player: "nina",
      card,
      source: "streak" as const,
    })),
    pauseReasons: ["incomingCard"],
  });

export const IncomingFullHand: Story = {
  args: {
    moments: [incomingCard],
    state: incoming(
      [up("block"), up("x-ray"), up("double")],
      ["remove-1-letter"],
    ),
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", { name: "Tirar Bloqueio da mão" }),
    );
    await expect(args.dispatch).toHaveBeenLastCalledWith(
      sent("resolveIncomingCard", { pending: 7, discard: 0 }),
    );
    // The big mark and the control line both refuse.
    for (const button of canvas.getAllByRole("button", {
      name: "Recusar a carta nova",
    })) {
      await userEvent.click(button);
      await expect(args.dispatch).toHaveBeenLastCalledWith(
        sent("resolveIncomingCard", { pending: 7, discard: "new" }),
      );
    }
    await expect(
      canvas.queryByRole("button", { name: "Guardar a carta nova" }),
    ).toBeNull();
  },
};

export const IncomingFaceDown: Story = {
  args: {
    moments: [incomingCard],
    state: incoming([up("block"), up("x-ray"), up("double")], ["shield"]),
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.innerHTML).not.toMatch(/shield|Escudo/i);
  },
};

const details = (held: HeldCard) =>
  makeState({
    players: players(3, { hand: [held] }),
    turn,
    cardDetails: { owner: "nina", index: 0 },
    pauseReasons: ["cardDetails"],
  });

export const CardDetailsRare: Story = {
  args: { moments: [cardDetails], state: details(up("toll", 2)) },
  play: async ({ args }) => {
    await pressEscape(args.dispatch);
    await expect(args.dispatch).toHaveBeenCalledWith(sent("closeCardDetails"));
  },
};

export const CardDetailsFaceDown: Story = {
  args: { moments: [cardDetails], state: details(down("capture")) },
  play: async ({ canvasElement }) => {
    // A face-down card lists all four defenses, each once, and never its id.
    await expect(canvasElement.innerHTML).not.toMatch(/capture/i);
    for (const id of defenses)
      await expect(
        within(canvasElement).getAllByText(t(`i18n-cards.${id}.name`)),
      ).toHaveLength(1);
  },
};

export const ShopSkip: Story = {
  args: { moments: [shop], state: shopping([up("block"), up("double")]) },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("button", { name: /Comprar/ })).toBeNull();
    // Shop's own Pular and the control line's.
    const skips = canvas.getAllByRole("button", { name: /Pular/ });
    for (const button of skips) await userEvent.click(button);
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).toHaveBeenCalledTimes(skips.length + 1);
    await expect(args.dispatch).toHaveBeenLastCalledWith(sent("shopSkip"));
  },
};

export const ShopFullHand: Story = {
  args: {
    moments: [shop],
    state: shopping([up("block"), up("x-ray"), down("reverse")]),
  },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getAllByRole("button", { name: /Pular/ }).at(-1)!,
    );
    await expect(args.dispatch).toHaveBeenCalledWith(sent("shopSkip"));
  },
};

export const Menu: Story = {
  args: { moments: [menu], state: menuOpen(5) },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("button", { name: "Adicionar jogador" }),
    ).toBeDisabled();
    await expect(canvas.getByText("Só no fim da rodada")).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: "Jogar com notebook e TV" }),
    ).toBeDisabled();
    await expect(
      canvas.getByText("Troca de tela no meio da partida chega em breve"),
    ).toBeVisible();

    await userEvent.click(canvas.getByRole("button", { name: /Fechar/ }));
    await expect(args.dispatch).toHaveBeenLastCalledWith(
      sent("setPause", { reason: "menu", paused: false }),
    );
    await userEvent.click(
      canvas.getByRole("button", { name: "Encerrar jogo e ver o pódio" }),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Encerrar" }));
    await expect(args.dispatch).toHaveBeenCalledTimes(2);
    await expect(args.dispatch).toHaveBeenLastCalledWith({ type: "endGame" });
  },
};

export const MenuTwoPlayers: Story = {
  args: { moments: [menu], state: menuOpen(2) },
  play: async ({ canvasElement }) => {
    for (const button of within(canvasElement).getAllByRole("button", {
      name: /^Tirar /,
    }))
      await expect(button).toBeDisabled();
  },
};

export const MenuAtRoundEnd: Story = {
  args: {
    moments: [menu],
    state: menuOpen(5, {
      turn: null,
      phase: { kind: "roundEnd", end: { kind: "nobody" } },
    }),
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", { name: "Adicionar jogador" }),
    );
    const field = canvas.getByRole("textbox", { name: "Nome do jogador" });
    // An unfocused tab fires no focus event for autoFocus, and user-event needs
    // one to track the field, or React never sees the typing.
    await fireEvent.focus(field);
    await userEvent.type(field, "Caio{Enter}");
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "playerJoins",
      name: "Caio",
    });
  },
};

export const MenuEightPlayers: Story = {
  args: { moments: [menu], state: menuOpen(8) },
};

const podiumButtons: Story["play"] = async ({ args, canvasElement }) => {
  const canvas = within(canvasElement);
  await userEvent.click(canvas.getByRole("button", { name: /Jogar de novo/ }));
  await expect(args.dispatch).toHaveBeenLastCalledWith({ type: "playAgain" });
  await userEvent.click(
    canvas.getByRole("button", { name: "Voltar ao lobby" }),
  );
  await expect(args.dispatch).toHaveBeenLastCalledWith({
    type: "backToLobby",
  });
  // Enter on the focused Voltar ao lobby presses it, not Jogar de novo.
  await userEvent.keyboard("{Enter}");
  await expect(args.dispatch).toHaveBeenCalledTimes(3);
  await expect(args.dispatch).toHaveBeenCalledWith({ type: "backToLobby" });
  // With nothing focused, Enter plays again.
  (document.activeElement as HTMLElement).blur();
  await userEvent.keyboard("{Enter}");
  await expect(args.dispatch).toHaveBeenLastCalledWith({ type: "playAgain" });
};

export const PodiumOneWinner: Story = {
  args: { moments: [podium], state: ended([31, 24, 18, 9]) },
  play: podiumButtons,
};

export const PodiumTie: Story = {
  args: { moments: [podium], state: ended([24, 31, 31, 12]) },
  play: podiumButtons,
};

export const PodiumEightPlayers: Story = {
  args: {
    moments: [podium],
    state: ended([12, 40, 27, 33, 8, 19, 40, 22]),
  },
  play: podiumButtons,
};
