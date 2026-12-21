import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState, type ReactNode } from "react";
import {
  expect,
  fireEvent,
  fn,
  userEvent,
  waitFor,
  within,
} from "storybook/test";

import { newLobby } from "../../engine/actions/lobby";
import { reduce } from "../../engine/reduce";
import type {
  ActionInput,
  GameEndMode,
  GameState,
  Settings,
} from "../../engine/types";
import { makePlayer } from "../../fixtures";
import { t } from "../../i18n";
import { restore } from "../../storage/history";
import type { Dispatch } from "../../storage/useGame";
import { useTvHeartbeat } from "../../tv/presence";
import { words } from "../../words";
import { AdminScreen } from "../admin/AdminScreen";
import { at, expectPage, viewport } from "../admin/pageCheck";
import { TvScreen } from "../tv/TvScreen";
import { WordsScreen } from "./WordsScreen";

const act = (state: GameState, input: ActionInput, seed = 1) =>
  reduce(state, { ...input, now: 1000, seed });

const rounds = (n: number): GameEndMode => ({ kind: "rounds", rounds: n });

/** The words page after Começar, with the same draw on every run. */
function page(
  gameEnd: GameEndMode = rounds(10),
  settings?: Partial<Settings>,
): GameState {
  const lobby = newLobby();
  return act(
    {
      ...lobby,
      settings: { ...lobby.settings, gameEnd, ...settings },
      players: ["Nina", "Leo", "Bia", "Davi", "Rui"].map((name, i) =>
        makePlayer(`p${i + 1}`, { name }),
      ),
      nextId: 10,
    },
    { type: "openWords" },
  );
}

/** The ten longest phrases of the game's list. */
const longest = (): GameState => ({
  ...page(),
  words: words.toSorted((a, b) => b.word.length - a.word.length).slice(0, 10),
});

/** Every action goes through the engine, as useGame would. */
function Live({ start, dispatch }: { start: GameState; dispatch: Dispatch }) {
  const [state, setState] = useState(start);
  const send: Dispatch = (input) => {
    dispatch(input);
    setState((s) => act(s, input, 7));
  };
  if (state.phase.kind === "lobby" && state.phase.checking)
    return <WordsScreen state={state} dispatch={send} />;
  return (
    <pre data-testid="after" className="p-8 text-xl text-cream-100">
      {JSON.stringify({
        phase: state.phase.kind,
        word: state.round?.word ?? null,
        category: state.round?.category ?? null,
        paused: state.pauseReasons,
      })}
    </pre>
  );
}

/** For the stories with the TV window open. */
function TvOpen({ children }: { children: ReactNode }) {
  useTvHeartbeat();
  return children;
}

const meta = {
  title: "Screens/Words",
  component: Live,
  parameters: { layout: "fullscreen", viewport },
  args: { start: page(), dispatch: fn() },
} satisfies Meta<typeof Live>;

export default meta;
type Story = StoryObj<typeof meta>;

const canvasOf = (el: HTMLElement) => within(el);
const rows = (el: HTMLElement) =>
  within(canvasOf(el).getByRole("list")).getAllByRole("listitem");
const field = (el: HTMLElement) =>
  // A field with suggestions is a combobox.
  canvasOf(el).getByRole("combobox", { name: /Palavra da rodada/ });
const startButton = (el: HTMLElement) =>
  canvasOf(el).getByRole("button", { name: "Começar jogo" });
const typeWord = (el: HTMLElement, value: string) =>
  fireEvent.change(field(el), { target: { value } });
const editRow = (el: HTMLElement, index: number) =>
  userEvent.click(
    within(rows(el)[index]!).getByRole("button", { name: /^Editar/ }),
  );
const saveButton = (el: HTMLElement) =>
  canvasOf(el).getByRole("button", { name: "Salvar" });

export const TenRounds: Story = {
  globals: at("1440x900"),
  play: async ({ canvasElement }) => {
    const canvas = canvasOf(canvasElement);
    await expect(rows(canvasElement)).toHaveLength(10);
    await expect(canvas.getByText("10 rodadas")).toBeVisible();
    await expect(canvas.getByText("Palavras do jogo")).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: /Partida/ }),
    ).toBeDisabled();
    await expect(canvas.queryByText(/Ver mais/)).toBeNull();
    await expectPage(canvasElement);
  },
};

export const OneRound: Story = {
  globals: at("1440x900"),
  args: { start: page(rounds(1)) },
  play: async ({ canvasElement }) => {
    await expect(rows(canvasElement)).toHaveLength(1);
    await expect(canvasOf(canvasElement).getByText("1 rodada")).toBeVisible();
    await expectPage(canvasElement);
  },
};

/** The list scrolls between the title and the bar. */
export const TwentyFiveRounds: Story = {
  args: { start: page(rounds(25)) },
  globals: at("1440x900"),
  play: async ({ canvasElement }) => {
    await expect(rows(canvasElement)).toHaveLength(25);
    await expectPage(canvasElement);
  },
};

export const Points: Story = {
  globals: at("1440x900"),
  args: { start: page({ kind: "points", target: 50 }) },
  play: async ({ canvasElement }) => {
    const canvas = canvasOf(canvasElement);
    await expect(canvas.getByText("Primeiras 10 palavras")).toBeVisible();
    await expect(
      canvas.getByText("As próximas são sorteadas durante o jogo"),
    ).toBeVisible();
    await expect(canvas.getByText("Meta: 50 pontos")).toBeVisible();
    await expectPage(canvasElement);
  },
};

export const AfterMore: Story = {
  args: Points.args,
  play: async ({ canvasElement, args }) => {
    const canvas = canvasOf(canvasElement);
    const first = rows(canvasElement).map((r) => r.textContent);
    await userEvent.click(
      canvas.getByRole("button", { name: "Ver mais 10 palavras" }),
    );
    await expect(args.dispatch).toHaveBeenCalledWith({ type: "moreWords" });
    await expect(rows(canvasElement)).toHaveLength(20);
    await expect(
      rows(canvasElement)
        .slice(0, 10)
        .map((r) => r.textContent),
    ).toEqual(first);
    await expect(canvas.getByText("Primeiras 20 palavras")).toBeVisible();
    await expectPage(canvasElement);
  },
};

export const Endless: Story = {
  globals: at("1440x900"),
  args: { start: page({ kind: "endless" }) },
  play: async ({ canvasElement }) => {
    const canvas = canvasOf(canvasElement);
    await expect(canvas.getByText("Primeiras 10 palavras")).toBeVisible();
    await expect(canvas.queryByText(/rodada|Meta/)).toBeNull();
  },
};

const longestAt = (size: Parameters<typeof at>[0]): Story => ({
  args: { start: longest() },
  globals: at(size),
  play: async ({ canvasElement }) => {
    await expectPage(canvasElement);
    // The longest content: a row open on its error too.
    await editRow(canvasElement, 0);
    await typeWord(canvasElement, "");
    await userEvent.click(saveButton(canvasElement));
    await expect(
      canvasOf(canvasElement).getByText("Escreva uma palavra"),
    ).toBeVisible();
    await expectPage(canvasElement);
  },
});

export const Longest480x600 = longestAt("480x600");
export const Longest960x600 = longestAt("960x600");
export const Longest1024x768 = longestAt("1024x768");
export const Longest1440x900 = longestAt("1440x900");
export const Longest2560x1080 = longestAt("2560x1080");

/** The longest word with no space stays on one line. */
export const TwentyThreeLetters: Story = {
  globals: at("960x600"),
  play: async ({ canvasElement, args }) => {
    await editRow(canvasElement, 3);
    await expect(field(canvasElement)).toHaveAttribute("maxlength", "23");
    await typeWord(canvasElement, "Anticonstitucionalmente");
    await userEvent.click(saveButton(canvasElement));
    await expect(args.dispatch).toHaveBeenLastCalledWith(
      expect.objectContaining({
        type: "editWord",
        index: 3,
        word: "Anticonstitucionalmente",
      }),
    );
    await expect(
      canvasOf(canvasElement).getByText("Anticonstitucionalmente"),
    ).toBeVisible();
    await expectPage(canvasElement);
  },
};

/** One row open: Começar jogo waits, and Cancelar gives the focus back to Editar. */
export const Editing: Story = {
  play: async ({ canvasElement, args }) => {
    const before = rows(canvasElement)[2]!.textContent;
    await editRow(canvasElement, 2);
    await expect(field(canvasElement)).toHaveFocus();
    await expect(startButton(canvasElement)).toBeDisabled();
    await typeWord(canvasElement, "Bolo de fubá");
    await userEvent.click(
      canvasOf(canvasElement).getByRole("button", { name: "Cancelar" }),
    );
    await expect(rows(canvasElement)[2]!.textContent).toBe(before);
    await expect(
      within(rows(canvasElement)[2]!).getByRole("button", { name: /^Editar/ }),
    ).toHaveFocus();
    await expect(args.dispatch).not.toHaveBeenCalled();
    await expect(startButton(canvasElement)).toBeEnabled();
    await editRow(canvasElement, 2);
    await expectPage(canvasElement);
  },
};

const refuses = (typed: string, message: string, setup?: string): Story => ({
  play: async ({ canvasElement, args }) => {
    if (setup) {
      await editRow(canvasElement, 1);
      await typeWord(canvasElement, setup);
      await userEvent.click(saveButton(canvasElement));
    }
    await editRow(canvasElement, 0);
    await typeWord(canvasElement, typed);
    await userEvent.click(saveButton(canvasElement));
    await expect(canvasOf(canvasElement).getByRole("alert")).toHaveTextContent(
      message,
    );
    await expect(field(canvasElement)).toHaveAttribute("aria-invalid", "true");
    await expect(field(canvasElement)).toHaveFocus();
    await expect(args.dispatch).toHaveBeenCalledTimes(setup ? 1 : 0);
    // Typing again clears it.
    await typeWord(canvasElement, typed + "a");
    await expect(canvasOf(canvasElement).queryByText(message)).toBeNull();
    await typeWord(canvasElement, typed);
    await userEvent.click(saveButton(canvasElement));
  },
});

export const ErrorEmpty = refuses("   ", "Escreva uma palavra");
export const ErrorCharacters = refuses(
  "Pingo d'água",
  "Use só letras, espaços e hífens",
);
export const ErrorForeignLetter = refuses(
  "Straße",
  "Use só letras, espaços e hífens",
);
export const ErrorListed = refuses(
  "BOLO DE FUBA",
  "Essa palavra já está na lista",
  "Bolo de fubá",
);

/** A word from the game's list brings its category; the host can still change it. */
export const Suggestion: Story = {
  play: async ({ canvasElement, args }) => {
    await editRow(canvasElement, 0);
    const category = canvasOf(canvasElement).getByRole("combobox", {
      name: "Categoria",
    });
    await fireEvent.change(category, { target: { value: "food" } });
    await typeWord(canvasElement, "Capivara");
    await expect(category).toHaveValue("animals");
    await expect(field(canvasElement)).toHaveAttribute("list");
    await fireEvent.change(category, { target: { value: "places" } });
    await userEvent.click(saveButton(canvasElement));
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "editWord",
      index: 0,
      word: "Capivara",
      category: "places",
    });
    await expect(
      within(rows(canvasElement)[0]!).getByText("Lugar"),
    ).toBeVisible();
  },
};

/** Every word was used or is listed: Sortear is greyed out, Editar still works. */
export const NothingLeftToDraw: Story = {
  args: {
    start: { ...page(), usedWords: words.map((entry) => entry.word) },
  },
  play: async ({ canvasElement }) => {
    for (const row of rows(canvasElement)) {
      await expect(
        within(row).getByRole("button", { name: /^Sortear/ }),
      ).toBeDisabled();
      await expect(
        within(row).getByRole("button", { name: /^Editar/ }),
      ).toBeEnabled();
    }
    await expectPage(canvasElement);
  },
};

export const Swap: Story = {
  play: async ({ canvasElement, args }) => {
    const before = rows(canvasElement).map((r) => r.textContent);
    const swap = within(rows(canvasElement)[4]!).getByRole("button", {
      name: /^Sortear/,
    });
    await userEvent.click(swap);
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "swapWord",
      index: 4,
    });
    const after = rows(canvasElement).map((r) => r.textContent);
    await expect(after[4]).not.toBe(before[4]);
    await expect(after.toSpliced(4, 1)).toEqual(before.toSpliced(4, 1));
    await expect(
      within(rows(canvasElement)[4]!).getByRole("button", { name: /^Sortear/ }),
    ).toHaveFocus();
  },
};

/** No TV window in Storybook: the header says so. */
export const TvOff: Story = {
  play: async ({ canvasElement }) => {
    await expect(
      canvasOf(canvasElement).getByText("TV não conectada"),
    ).toBeVisible();
  },
};

export const TvOn: Story = {
  decorators: [
    (Story) => (
      <TvOpen>
        <Story />
      </TvOpen>
    ),
  ],
  play: async ({ canvasElement }) => {
    await expect(
      // The heartbeat is polled once a second.
      await canvasOf(canvasElement).findByText(
        "TV conectada",
        {},
        { timeout: 3000 },
      ),
    ).toBeVisible();
  },
};

/** The second click of the lobby's double-click lands on Começar jogo: it does nothing. */
export const DoubleClick: Story = {
  play: async ({ canvasElement, args }) => {
    const start = startButton(canvasElement);
    await expect(await fireEvent.mouseDown(start, { detail: 2 })).toBe(false);
    await fireEvent.click(start, { detail: 2 });
    await expect(args.dispatch).not.toHaveBeenCalled();
  },
};

/** Sortear, Editar, then Começar jogo: round 1 has the checked first word, paused. */
export const WholeFlow: Story = {
  play: async ({ canvasElement, args }) => {
    await userEvent.click(
      within(rows(canvasElement)[1]!).getByRole("button", { name: /^Sortear/ }),
    );
    await editRow(canvasElement, 0);
    await typeWord(canvasElement, "  Pão  de Mel ");
    await fireEvent.change(
      canvasOf(canvasElement).getByRole("combobox", { name: "Categoria" }),
      { target: { value: "food" } },
    );
    await userEvent.click(saveButton(canvasElement));
    await expect(canvasOf(canvasElement).getByText("Pão de mel")).toBeVisible();
    await userEvent.click(startButton(canvasElement));
    await expect(args.dispatch).toHaveBeenLastCalledWith({
      type: "createGame",
    });
    const after = JSON.parse(
      (await canvasOf(canvasElement).findByTestId("after")).textContent ?? "",
    ) as { phase: string; word: string; category: string; paused: string[] };
    await expect(after).toEqual({
      phase: "turn",
      word: "pão de mel",
      category: "food",
      paused: ["manual"],
    });
  },
};

/** Voltar goes back to the lobby. */
export const Back: Story = {
  play: async ({ canvasElement, args }) => {
    await userEvent.click(
      canvasOf(canvasElement).getByRole("button", { name: "Voltar" }),
    );
    await expect(args.dispatch).toHaveBeenCalledWith({ type: "backToLobby" });
    await expect(
      await canvasOf(canvasElement).findByTestId("after"),
    ).toHaveTextContent('"phase":"lobby"');
  },
};

/** Round 1 ended; "next round" can be undone, as useGame does it. */
function UndoLive({ dispatch }: { dispatch: Dispatch }) {
  const [game, setGame] = useState(() => {
    const started = act(act(page(), { type: "createGame" }), {
      type: "setPause",
      reason: "manual",
      paused: false,
    });
    return {
      state: act(started, { type: "judgeGuess", correct: true }),
      before: null as { state: GameState; at: number } | null,
    };
  });
  const { state } = game;
  return (
    <>
      <AdminScreen
        state={state}
        dispatch={(action) => {
          dispatch(action);
          const now = Date.now();
          setGame((g) => {
            if (action.type === "undo")
              return g.before
                ? { state: restore(g.before, g.state, now), before: null }
                : g;
            return {
              state: reduce(g.state, { ...action, now, seed: 3 }),
              before:
                action.type === "nextRound" ||
                action.type === "closeLastPlaceCards"
                  ? { state: g.state, at: now }
                  : g.before,
            };
          });
        }}
      />
      <output data-testid="list" hidden>
        {JSON.stringify({
          word: state.round?.word,
          left: state.words?.map((w) => w.word),
        })}
      </output>
    </>
  );
}

export const UndoNextRound: StoryObj<typeof UndoLive> = {
  render: (args) => <UndoLive {...args} />,
  args: { dispatch: fn() },
  play: async ({ canvasElement }) => {
    const canvas = canvasOf(canvasElement);
    const read = () =>
      JSON.parse(canvas.getByTestId("list").textContent ?? "") as {
        word: string;
        left: string[];
      };
    const ended = read();
    const next = t("screen-single.nextRound");
    // Round 2 starts after the last-place cards, when there are any.
    const goOn = async () => {
      const button = canvas.queryByRole("button", { name: next });
      if (button) await userEvent.click(button);
      const shown = canvas.queryByRole("button", { name: /^Continuar/ });
      if (shown) {
        await waitFor(() => expect(shown).toBeEnabled(), { timeout: 5000 });
        await userEvent.click(shown);
      }
    };
    await goOn();
    const second = read();
    await expect(second.word).toBe(ended.left[0]);
    await expect(second.left).toEqual(ended.left.slice(1));
    await userEvent.click(canvas.getByRole("button", { name: /^Desfazer/ }));
    await expect(read().left).toEqual(ended.left);
    await expect(read().word).toBe(ended.word);
    await goOn();
    await expect(read()).toEqual(second);
  },
};

/** The TV while the host checks: "Já vai começar", and no word. */
export const TvWhileChecking: StoryObj<typeof TvScreen> = {
  render: () => <TvScreen state={longest()} />,
  play: async ({ canvasElement }) => {
    await expect(
      await canvasOf(canvasElement).findByText(t("ui-startup.soon")),
    ).toBeInTheDocument();
    const text = canvasElement.textContent?.toLowerCase() ?? "";
    for (const { word } of longest().words!)
      await expect(text).not.toContain(word);
  },
};
