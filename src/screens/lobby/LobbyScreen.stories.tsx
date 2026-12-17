import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fireEvent, fn, userEvent, within } from "storybook/test";

import { defaultSettings } from "../../engine/actions/lobby";
import { reduce } from "../../engine/reduce";
import type { Player, Settings } from "../../engine/types";
import { makePlayer, makeState } from "../../fixtures";
import { expectFit } from "../../hooks/fitCheck";
import { LobbyScreen } from "./LobbyScreen";

const lobby = (names: string[], settings?: Partial<Settings>) =>
  makeState({
    phase: { kind: "lobby" },
    round: null,
    turn: null,
    roundNumber: 0,
    settings: { ...defaultSettings, ...settings },
    players: names.map((name, i): Player => makePlayer(`p${i + 1}`, { name })),
    nextId: names.length + 1,
  });

const meta = {
  title: "Screens/Lobby",
  component: LobbyScreen,
  parameters: { layout: "fullscreen" },
  args: { state: lobby([]), dispatch: fn() },
} satisfies Meta<typeof LobbyScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** "Primeira vez, sem jogadores". */
export const Empty: Story = {};

/** The main board. */
export const FivePlayers: Story = {
  args: { state: lobby(["Bia", "Leo", "Nina", "Davi", "Rui"]) },
};

export const OnePlayer: Story = {
  args: { state: lobby(["Bia"]) },
};

export const InvalidNames: Story = {
  args: { state: lobby(["Bia", "", "Ana Lu", "aná lu"]) },
};

/** "Com 8 jogadores, em uma tela". */
export const EightPlayers: Story = {
  args: {
    state: lobby(
      [
        "Bia",
        "Maria Eduarda Albuquerque",
        "Nina",
        "Davi",
        "Rui",
        "Leo",
        "Caio",
        "Lia",
      ],
      { screenMode: "single" },
    ),
  },
};

export const ShopOn: Story = {
  args: {
    state: lobby(["Bia", "Leo", "Nina", "Davi", "Rui"], { shop: true }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByText("Mais opções"));
    // The open panel is taller than its 700px, so it scrolls to the prices.
    canvas.getByText("Preços da loja").scrollIntoView({ block: "center" });
  },
};

export const SplitTvOff: Story = {
  args: { state: lobby(["Bia", "Leo", "Nina"], { screenMode: "split" }) },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const start = canvas.getByRole("button", { name: "Começar" });

    await userEvent.click(start);
    await userEvent.click(canvas.getByRole("button", { name: /Voltar/ }));
    await expect(canvas.queryByRole("dialog")).toBeNull();

    await userEvent.click(start);
    await userEvent.click(
      canvas.getByRole("button", { name: /Começar assim mesmo/ }),
    );
    await expect(args.dispatch).toHaveBeenCalledWith({ type: "createGame" });

    // Open again, to leave the warning on screen.
    await userEvent.click(start);
  },
};

/** Reduces every action, so the whole lobby can be played up to the start. */
export const Live: Story = {
  render: function Render() {
    const [state, setState] = useState(() => lobby([]));
    if (state.phase.kind === "lobby")
      return (
        <LobbyScreen
          state={state}
          dispatch={(action) =>
            setState((s) =>
              reduce(s, { ...action, now: Date.now(), seed: Math.random() }),
            )
          }
        />
      );
    return (
      <pre data-testid="started" className="p-8 text-xl">
        {JSON.stringify(
          {
            phase: state.phase.kind,
            hands: Object.fromEntries(
              state.players.map((p) => [p.name, p.hand.length]),
            ),
          },
          null,
          2,
        )}
      </pre>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Uma tela" }));
    const add = canvas.getByRole("button", { name: "Adicionar jogador" });
    await userEvent.click(add);
    await userEvent.click(add);
    await userEvent.click(add);

    // userEvent.clear + type (and keyboard over the selected name) change
    // the input's text, but React's onChange never sees it here, so the
    // record keeps "Jogador 1". One input event renames it instead.
    const first = canvas.getByRole("textbox", { name: "Nome do jogador 1" });
    await fireEvent.input(first, { target: { value: "Bia" } });
    await expect(canvas.getByText("Bia começa")).toBeVisible();

    await userEvent.click(canvas.getByRole("button", { name: "Começar" }));
    const started = JSON.parse(
      (await canvas.findByTestId("started")).textContent ?? "",
    ) as { phase: string; hands: Record<string, number> };
    await expect(started).toEqual({
      phase: "turn",
      hands: { Bia: 2, "Jogador 2": 2, "Jogador 3": 2 },
    });
  },
};

/** The lobby in a window of another shape: it grows up to 2.4:1 and 4:3. */
const fit = (size: string, bands: "none" | "y"): Story => ({
  args: FivePlayers.args,
  globals: { viewport: { value: size, isRotated: false } },
  play: ({ canvasElement }) => expectFit(canvasElement, bands),
});

export const Fit1024x768: Story = fit("1024x768", "none");
export const Fit1280x800: Story = fit("1280x800", "none");
export const Fit1366x768: Story = fit("1366x768", "none");
export const Fit1440x1080: Story = fit("1440x1080", "none");
export const Fit1920x1200: Story = fit("1920x1200", "none");
export const Fit2560x1080: Story = fit("2560x1080", "none");
/** Past 4:3: stone bands above and below. */
export const Fit1280x1024: Story = fit("1280x1024", "y");
