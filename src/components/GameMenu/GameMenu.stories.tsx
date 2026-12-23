import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fireEvent, fn, userEvent, within } from "storybook/test";

import { nameIsFree } from "../../engine/actions/lobby";
import { reduce } from "../../engine/reduce";
import type { ActionInput, GameState, Player } from "../../engine/types";
import { hostView } from "../../engine/view";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { gameMenuProps } from "../../screens/gameMenu";
import { GameMenu, type MenuPlayer } from "./GameMenu";

const names = (...list: string[]) =>
  list.map((name, i): MenuPlayer => ({
    id: `p${i + 1}`,
    name,
    away: false,
    canRemove: true,
  }));

/** The same list with these players away. */
const away = (players: MenuPlayer[], ...ids: string[]) =>
  players.map((p) => ({ ...p, away: ids.includes(p.id) }));

// nameIsFree only reads id and name.
const freeIn = (players: Pick<Player, "id" | "name">[]) => (name: string) =>
  nameIsFree(players as Player[], name);

const five = names("Bia", "Leo", "Nina", "Davi", "Rui");
const eight = names("Bia", "Leo", "Nina", "Davi", "Rui", "Ana", "Caio", "Lia");
const two = names("Bia", "Leo");
const long = names(
  "Maria Eduarda Albuquerque",
  "João Pedro Vasconcelos",
  "Ana Beatriz Figueiredo",
);

const meta = {
  title: "Components/GameMenu",
  component: GameMenu,
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      // A 1440×900 notebook; the panel sits above the 90 px control line, as in single-screen.html.
      <div className="relative h-225 w-360 overflow-hidden texture-stone">
        <div className="absolute top-0 right-0 h-202.5">
          <Story />
        </div>
      </div>
    ),
  ],
  args: {
    players: five,
    currentPlayer: "p3",
    isNameFree: freeIn(five),
    screenMode: "single",
    paused: false,
    onTogglePause: fn(),
    onPeek: fn(),
    onSkipWord: fn(),
    tickSeconds: 10,
    onTickSeconds: fn(),
    onRemove: fn(),
    onAway: fn(),
    onBack: fn(),
    onAddPlayer: fn(),
    onSwitchMode: fn(),
    onEndGame: fn(),
    onClose: fn(),
  },
} satisfies Meta<typeof GameMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SingleScreenRoundEnd: Story = {};

export const AdminNoPeek: Story = {
  args: { screenMode: "split", onPeek: undefined, showEsc: false },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByText("Esc")).toBeNull();
  },
};

export const AddingOffMidRound: Story = {
  args: { addBlocked: "midRound" },
};

export const AddingOffInShop: Story = {
  args: { addBlocked: "shop" },
};

/** A streak, prize or last-place card is shown, or a full-hand choice waits. */
export const AddingOffWhileCardWaits: Story = {
  args: { addBlocked: "card" },
};

/** The note says what happens once the menu closes: the clock is stopped under it anyway. */
export const Paused: Story = { args: { paused: true } };

/**
 * A mouse click gives the focus back to the panel, so Space doesn't flip the
 * pause. Whoever got to the button with Tab keeps it.
 */
export const TogglesPause: Story = {
  render: function Render(args) {
    const [paused, setPaused] = useState(args.paused);
    return (
      <GameMenu
        {...args}
        paused={paused}
        onTogglePause={() => {
          args.onTogglePause?.();
          setPaused(!paused);
        }}
      />
    );
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Ao fechar, o jogo continua")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Pausar" }));
    await expect(
      canvas.getByText("Ao fechar, o jogo fica pausado"),
    ).toBeVisible();
    await expect(canvas.getByRole("dialog")).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(args.onTogglePause).toHaveBeenCalledOnce();

    await userEvent.tab();
    await userEvent.tab();
    const button = canvas.getByRole("button", { name: "Continuar" });
    await expect(button).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(args.onTogglePause).toHaveBeenCalledTimes(2);
    await expect(button).toHaveFocus();
    await expect(button).toHaveAccessibleName("Pausar");
    await expect(args.onClose).not.toHaveBeenCalled();
  },
};

const ticking = (tickSeconds: number): Story => ({ args: { tickSeconds } });
export const TicksOff: Story = ticking(0);
export const Ticks5: Story = ticking(5);
export const Ticks15: Story = ticking(15);

/** A click changes it at once, and the menu stays open. */
export const ChoosesTicks: Story = {
  render: function Render(args) {
    const [seconds, setSeconds] = useState(args.tickSeconds);
    return (
      <GameMenu
        {...args}
        tickSeconds={seconds}
        onTickSeconds={(next) => {
          args.onTickSeconds(next);
          setSeconds(next);
        }}
      />
    );
  },
  play: async ({ args, canvasElement }) => {
    const group = within(
      within(canvasElement).getByRole("group", {
        name: "Som nos últimos segundos",
      }),
    );
    const button = (name: string) => group.getByRole("button", { name });
    await expect(button("10 s")).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(button("Desligado"));
    await expect(args.onTickSeconds).toHaveBeenCalledExactlyOnceWith(0);
    await expect(button("Desligado")).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(button("15 s"));
    await expect(args.onTickSeconds).toHaveBeenLastCalledWith(15);
    await expect(args.onClose).not.toHaveBeenCalled();
  },
};

/** No word in play. */
export const PeekOff: Story = {
  args: { canPeek: false },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("button", { name: "Ver a palavra" }),
    ).toBeDisabled();
  },
};

export const AtPodium: Story = {
  args: {
    currentPlayer: null,
    onTogglePause: undefined,
    canPeek: false,
    onSkipWord: undefined,
    players: five.map((p) => ({
      ...p,
      canRemove: false,
      awayBlocked: "podium",
    })),
    addBlocked: "podium",
    onEndGame: undefined,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const button of [
      ...canvas.getAllByRole("button", { name: /^Tirar / }),
      canvas.getByRole("button", { name: "Pausar" }),
      canvas.getByRole("button", { name: "Pular palavra" }),
      canvas.getByRole("button", { name: "Adicionar jogador" }),
      canvas.getByRole("button", { name: "Encerrar jogo e ver o pódio" }),
    ])
      await expect(button).toBeDisabled();
    // The next game keeps it.
    for (const button of within(
      canvas.getByRole("group", { name: "Som nos últimos segundos" }),
    ).getAllByRole("button"))
      await expect(button).toBeEnabled();
    await expect(canvas.queryByText(/^Ao fechar/)).toBeNull();
    // Under the players, and under "Adicionar jogador".
    await expect(canvas.getAllByText("O jogo acabou")).toHaveLength(2);
  },
};

/** The panel takes the focus, so no key presses a button by accident. */
export const OpensOnDialog: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("dialog")).toHaveFocus();
    await userEvent.keyboard(" {Enter}");
    for (const call of [
      args.onClose,
      args.onTogglePause,
      args.onPeek,
      args.onSkipWord,
      args.onRemove,
      args.onAddPlayer,
      args.onSwitchMode,
      args.onEndGame,
    ])
      await expect(call).not.toHaveBeenCalled();
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: /^Fechar/ })).toHaveFocus();
  },
};

export const EightPlayers: Story = {
  args: {
    players: eight,
    currentPlayer: "p8",
    isNameFree: freeIn(eight),
    addBlocked: "full",
  },
};

/** A 1024x640 window, less the 90 px control line: how long the clock ticks shows without scrolling. */
export const EightPlayers1024x640: Story = {
  args: EightPlayers.args,
  decorators: [
    (Story) => (
      <div className="h-137.5">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const box = canvas.getByRole("dialog").getBoundingClientRect();
    await expect(box.height).toBe(550);
    await expect(
      canvas
        .getByRole("group", { name: "Som nos últimos segundos" })
        .getBoundingClientRect().bottom,
    ).toBeLessThan(box.bottom);
  },
};

/** In a short box the title and Fechar stay while the rest scrolls. */
export const ShortBox: Story = {
  args: EightPlayers.args,
  decorators: [
    (Story) => (
      <div className="h-100">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const close = canvas.getByRole("button", { name: /^Fechar/ });
    const { top } = close.getBoundingClientRect();
    const end = canvas.getByRole("button", {
      name: "Encerrar jogo e ver o pódio",
    });
    end.scrollIntoView({ block: "nearest" });
    const box = canvas.getByRole("dialog").getBoundingClientRect();
    await expect(box.height).toBe(400);
    await expect(end.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      box.bottom,
    );
    await expect(close.getBoundingClientRect().top).toBe(top);
  },
};

export const TwoPlayers: Story = {
  args: {
    players: two.map((p) => ({
      ...p,
      canRemove: false,
      awayBlocked: "twoLeft",
    })),
    currentPlayer: "p1",
    isNameFree: freeIn(two),
  },
};

export const LongNames: Story = {
  args: { players: long, currentPlayer: "p1", isNameFree: freeIn(long) },
};

/** One click each way, with no question. A mouse click gives the focus back to the panel, as Pausar does. */
export const MarksAwayAndBack: Story = {
  args: { players: away(five, "p4") },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const box = (name: string) =>
      canvas.getByRole("checkbox", { name: `Presente: ${name}` });
    await expect(box("Leo")).toBeChecked();
    await expect(box("Davi")).not.toBeChecked();
    await expect(canvas.getAllByText("Ausente")).toHaveLength(1);

    await userEvent.click(box("Leo"));
    await expect(args.onAway).toHaveBeenCalledExactlyOnceWith("p2");
    await expect(canvas.getByRole("dialog")).toHaveFocus();
    await userEvent.click(box("Davi"));
    await expect(args.onBack).toHaveBeenCalledExactlyOnceWith("p4");
    await expect(args.onClose).not.toHaveBeenCalled();
  },
};

export const EightPlayersTwoAway: Story = {
  args: { ...EightPlayers.args, players: away(eight, "p4", "p7") },
};

export const LongNamesOneAway: Story = {
  args: { ...LongNames.args, players: away(long, "p2") },
};

/** A real game with Davi away. */
const realGame = (
  overrides: Partial<GameState>,
  names = ["Bia", "Leo", "Rui", "Davi"],
) =>
  makeState({
    settings: { ...sampleSettings, shop: true },
    players: names.map((name, i) =>
      makePlayer(`p${i + 1}`, { name, away: name === "Davi" }),
    ),
    round: makeRound(),
    turn: { player: "p1" },
    ...overrides,
  });

/** Its menu, through the props both screens use. */
const inGame = (
  overrides: Partial<GameState>,
  expected: {
    /** The names whose box, and whose Tirar, can be clicked. */
    boxes: string[];
    remove: string[];
    note: string | null;
  },
  names = ["Bia", "Leo", "Rui", "Davi"],
): Story => ({
  render: (args) => (
    <GameMenu
      {...args}
      {...gameMenuProps(hostView(realGame(overrides, names)), fn())}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const name of names) {
      const box = canvas.getByRole("checkbox", { name: `Presente: ${name}` });
      const remove = canvas.getByRole("button", { name: `Tirar ${name}` });
      await expect([name, box.matches(":enabled")]).toEqual([
        name,
        expected.boxes.includes(name),
      ]);
      await expect([name, remove.matches(":enabled")]).toEqual([
        name,
        expected.remove.includes(name),
      ]);
    }
    const next = canvas.getByRole("list").nextElementSibling;
    await expect(next?.tagName === "DIV" ? next.textContent : null).toBe(
      expected.note,
    );
  },
});

const all = ["Bia", "Leo", "Rui", "Davi"];
const biaWaits = [
  { id: 1, player: "p1", card: "shield", source: "streak" },
] satisfies GameState["pendingCards"];
const trio = ["Bia", "Leo", "Davi"];

export const AllCanGoAway: Story = inGame(
  {},
  { boxes: all, remove: all, note: null },
);

/** Davi is away, so he can come back or be removed. */
export const TwoPresentAmongMore: Story = inGame(
  {},
  {
    boxes: ["Davi"],
    remove: ["Davi"],
    note: "Pelo menos 2 jogadores presentes",
  },
  trio,
);

export const AwayOffInCutIn: Story = inGame(
  { phase: { kind: "cutInGuess", player: "p2" } },
  { boxes: [], remove: all, note: "Não durante o Fura-fila" },
);

export const AwayWorksInShop: Story = inGame(
  {
    turn: null,
    phase: { kind: "shop", order: ["p1"], index: 0, option: null },
  },
  { boxes: all, remove: all, note: null },
);

export const AwayOffAtPodium: Story = inGame(
  { turn: null, phase: { kind: "podium", winners: ["p1"] } },
  { boxes: [], remove: [], note: "O jogo acabou" },
);

/** Only the player whose card waits. */
export const AwayOffWhileCardWaits: Story = inGame(
  { pendingCards: biaWaits },
  {
    boxes: ["Leo", "Rui", "Davi"],
    remove: all,
    note: "Biatem carta esperando",
  },
);

/** It is in the hand already, and on screen until Continuar. */
export const AwayOffWhileLastPlaceCardShows: Story = inGame(
  {
    turn: null,
    phase: { kind: "roundEnd", end: { kind: "nobody" } },
    players: all.map((name, i) =>
      makePlayer(`p${i + 1}`, {
        name,
        away: name === "Davi",
        hand: [{ card: "x-ray", faceUp: true, roundsLeft: null }],
      }),
    ),
    heldBack: [{ kind: "lastPlaceCards", players: ["p1"] }],
  },
  {
    boxes: ["Leo", "Rui", "Davi"],
    remove: all,
    note: "Biatem carta esperando",
  },
);

/** The whole list's reason comes before one player's. */
export const OneReasonAtATime: Story = inGame(
  { pendingCards: biaWaits },
  {
    boxes: ["Davi"],
    remove: ["Davi"],
    note: "Pelo menos 2 jogadores presentes",
  },
  trio,
);

/** The name is cut, never the reason. */
export const LongNameCardWaits: Story = {
  args: {
    ...LongNames.args,
    players: long.map((p, i) =>
      i === 0
        ? {
            ...p,
            name: "Maria Eduarda Albuquerque de Vasconcelos Figueiredo",
            awayBlocked: "card",
          }
        : p,
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const reason = canvas.getByText("tem carta esperando");
    await expect(reason.getBoundingClientRect().right).toBeLessThanOrEqual(
      canvas.getByRole("list").getBoundingClientRect().right,
    );
  },
};

export const RemovingAPlayer: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Tirar Leo" }));
    await expect(canvas.getByText("Tirar Leo do jogo?")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Voltar" }));
    await expect(args.onRemove).not.toHaveBeenCalled();
    await expect(canvas.queryByText("Tirar Leo do jogo?")).toBeNull();
    await expect(
      canvas.getByRole("button", { name: "Tirar Leo" }),
    ).toHaveFocus();

    await userEvent.click(canvas.getByRole("button", { name: "Tirar Leo" }));
    await userEvent.click(canvas.getByRole("button", { name: "Tirar" }));
    await expect(args.onRemove).toHaveBeenCalledOnce();
    await expect(args.onRemove).toHaveBeenCalledWith("p2");
  },
};

export const AddingAPlayer: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", { name: "Adicionar jogador" }),
    );
    const field = canvas.getByRole("textbox", { name: "Nome do jogador" });
    // An unfocused tab fires no focus event for autoFocus, and user-event needs
    // one to track the field, or React never sees the typing.
    await fireEvent.focus(field);
    await userEvent.type(field, " bia ");
    await expect(
      canvas.getByRole("button", { name: "Adicionar" }),
    ).toBeDisabled();
    await expect(canvas.getByText("Já tem alguém com esse nome")).toBeVisible();

    await userEvent.clear(field);
    await userEvent.type(field, "Ana{Enter}");
    await expect(args.onAddPlayer).toHaveBeenCalledOnce();
    await expect(args.onAddPlayer).toHaveBeenCalledWith("Ana");
  },
};

export const EndingTheGame: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", { name: "Encerrar jogo e ver o pódio" }),
    );
    await expect(canvas.getByText("Encerrar o jogo agora?")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Encerrar" }));
    await expect(args.onEndGame).toHaveBeenCalledOnce();
  },
};

/** Asks first: undo can't hide a word everyone has seen. */
export const SkippingTheWord: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const skip = () => canvas.getByRole("button", { name: "Pular palavra" });
    await userEvent.click(skip());
    await expect(canvas.getByText("Pular esta palavra?")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Pular" })).toHaveFocus();
    await userEvent.click(canvas.getByRole("button", { name: "Voltar" }));
    await expect(skip()).toHaveFocus();
    await expect(args.onSkipWord).not.toHaveBeenCalled();

    await userEvent.click(skip());
    await userEvent.click(canvas.getByRole("button", { name: "Pular" }));
    await expect(args.onSkipWord).toHaveBeenCalledOnce();
  },
};

export const AskingToSkip: Story = {
  args: AdminNoPeek.args,
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Pular palavra" }),
    );
  },
};

/** "Ver a palavra" stays live, and a long name is cut, never the reason. */
export const SkipOffWhileCardWaits: Story = {
  args: {
    onSkipWord: undefined,
    skipWaitsFor: "Maria Eduarda Albuquerque de Vasconcelos Figueiredo",
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const skip = canvas.getByRole("button", { name: "Pular palavra" });
    await expect(skip).toBeDisabled();
    await expect(
      canvas.getByRole("button", { name: "Ver a palavra" }),
    ).toBeEnabled();
    await expect(
      canvas.getByText("tem carta esperando").getBoundingClientRect().right,
    ).toBeLessThanOrEqual(skip.getBoundingClientRect().right);
  },
};

/** Whether each real game state lets the word be skipped, and the note under the button. */
const skipIn = (
  overrides: Partial<GameState>,
  enabled: boolean,
  note: string | null = null,
): Story => ({
  ...inGame(overrides, { boxes: [], remove: [], note: null }),
  play: async ({ canvasElement }) => {
    const skip = within(canvasElement).getByRole("button", {
      name: "Pular palavra",
    });
    await expect(skip.matches(":enabled")).toBe(enabled);
    const next = skip.nextElementSibling?.textContent;
    await expect(next).toBe(note ?? "Som nos últimos segundos");
  },
});

export const SkipWorksInTurn: Story = skipIn({}, true);
export const SkipWorksPaused: Story = skipIn(
  { pauseReasons: ["manual", "menu"] },
  true,
);
export const SkipWorksInCutIn: Story = skipIn(
  { phase: { kind: "cutInGuess", player: "p2" } },
  true,
);
export const SkipOffInGameWhileCardWaits: Story = skipIn(
  { pendingCards: biaWaits },
  false,
  "Biatem carta esperando",
);
/** No word in play, so no note even with a card waiting. */
export const SkipOffAtRoundEnd: Story = skipIn(
  {
    turn: null,
    phase: { kind: "roundEnd", end: { kind: "nobody" } },
    pendingCards: biaWaits,
  },
  false,
);
export const SkipOffInShop: Story = skipIn(
  {
    turn: null,
    phase: { kind: "shop", order: ["p1"], index: 0, option: null },
  },
  false,
);
export const SkipOffAtPodium: Story = skipIn(
  { turn: null, phase: { kind: "podium", winners: ["p1"] } },
  false,
);

/** The menu closes, and the round end still has the event its reveal plays from. */
export const SkipClosesTheMenu: Story = {
  render: function Render(args) {
    const [state, setState] = useState(() =>
      realGame({ pauseReasons: ["menu"] }),
    );
    const dispatch = (action: ActionInput) =>
      setState((now) => reduce(now, { ...action, now: 0, seed: 0 }));
    return state.pauseReasons.includes("menu") ? (
      <GameMenu {...args} {...gameMenuProps(hostView(state), dispatch)} />
    ) : (
      <p className="text-cream-100">
        {[state.phase.kind, ...state.events.map((e) => e.kind)].join(" ")}
      </p>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", { name: "Pular palavra" }),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Pular" }));
    await expect(canvas.getByText(/^roundEnd .*roundEnded/)).toBeVisible();
    await expect(canvas.queryByRole("dialog")).toBeNull();
  },
};
