import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fireEvent, fn, userEvent, within } from "storybook/test";

import { defaultSettings } from "../../engine/actions/lobby";
import { reduce } from "../../engine/reduce";
import type { Player, Settings } from "../../engine/types";
import { makePlayer, makeState } from "../../fixtures";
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

/** Everything drawn: a control, or one line of text with its node. */
interface Item {
  node: Element | Text;
  rect: DOMRect;
}

const controls = "button, input, summary";
const label = (node: Element | Text) =>
  node instanceof Element
    ? `<${node.tagName.toLowerCase()}> ${node.getAttribute("aria-label") ?? node.textContent}`
    : `"${node.data}"`;

// It scrolls to a field's text, which can leave 6.5px of the field out of view.
const inSafari = /Version\/.* Safari/.test(navigator.userAgent);

const nextFrame = () =>
  new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));

/**
 * Checks a page made of a part that scrolls and a part that doesn't: nothing
 * is clipped or overlaps, and every control can be reached. 1px of slack.
 */
async function checkPage(scrolling: Element, fixed: Element) {
  await document.fonts.ready;
  // Opening "Mais opções" scrolls on its toggle event, a task later.
  await new Promise((resolve) => setTimeout(resolve, 100));

  const problems: string[] = [];
  const focused = document.activeElement;
  const scrollTop = scrolling.scrollTop;
  const parts = [scrolling, fixed];
  const isName = (el: Element) =>
    el.matches("input") || getComputedStyle(el).textOverflow === "ellipsis";
  // False inside a closed <details>.
  const visible = (el: Element) => el.checkVisibility();

  for (const part of parts)
    for (const el of [part, ...part.querySelectorAll("*")]) {
      if (el instanceof SVGElement || isName(el) || !visible(el)) continue;
      if (getComputedStyle(el).display === "inline") continue;
      if (el.scrollWidth > el.clientWidth + 1)
        problems.push(`cut at the side: ${label(el)}`);
      if (el === scrolling) continue;
      // A heading's letters are a little taller than its tight line.
      const slack = el.matches("h2")
        ? parseFloat(getComputedStyle(el).fontSize) * 0.1
        : 1;
      if (el.scrollHeight > el.clientHeight + slack)
        problems.push(`cut at the bottom: ${label(el)}`);
    }

  const itemsOf = (part: Element) => {
    const items: Item[] = [...part.querySelectorAll(controls)]
      .filter(visible)
      .map((node) => ({ node, rect: node.getBoundingClientRect() }));
    const texts = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      const node = texts.currentNode as Text;
      const parent = node.parentElement!;
      if (!node.data.trim() || !visible(parent)) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      // A cut name's text runs on past its element.
      const rects = isName(parent)
        ? [parent.getBoundingClientRect()]
        : range.getClientRects();
      for (const rect of rects) items.push({ node, rect });
    }
    return items;
  };
  const overlap = (a: DOMRect, b: DOMRect, slack: number) =>
    Math.min(a.right, b.right) - Math.max(a.left, b.left) > slack &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > slack;

  if (
    overlap(scrolling.getBoundingClientRect(), fixed.getBoundingClientRect(), 1)
  )
    problems.push("the two parts overlap");
  for (const items of parts.map(itemsOf))
    items.forEach((a, i) => {
      for (const b of items.slice(i + 1)) {
        if (a.node.contains(b.node) || b.node.contains(a.node)) continue;
        // Text rects can be taller than their line.
        const texts = a.node instanceof Text && b.node instanceof Text;
        if (overlap(a.rect, b.rect, texts ? 3 : 1))
          problems.push(`overlap: ${label(a.node)} and ${label(b.node)}`);
      }
    });

  // "começa" included, whatever the name's length.
  const edge = fixed.getBoundingClientRect();
  for (const { node, rect } of itemsOf(fixed))
    if (
      rect.left < edge.left - 1 ||
      rect.right > edge.right + 1 ||
      rect.top < edge.top - 1 ||
      rect.bottom > edge.bottom + 1
    )
      problems.push(`outside the fixed part: ${label(node)}`);

  for (const part of parts)
    for (const el of part.querySelectorAll<HTMLElement>(controls)) {
      if (!visible(el)) continue;
      if (el.matches(":disabled")) el.scrollIntoView({ block: "nearest" });
      else el.focus();
      // Safari scrolls to the focused control a frame later.
      await nextFrame();
      const r = el.getBoundingClientRect();
      const view = part.getBoundingClientRect();
      const slack = inSafari && el.matches("input") ? 7 : 1;
      if (
        r.left < view.left - 1 ||
        r.top < view.top - slack ||
        r.right > view.right + 1 ||
        r.bottom > view.bottom + slack
      )
        problems.push(`out of view: ${label(el)}`);
      const hit = document.elementFromPoint(
        r.left + r.width / 2,
        r.top + r.height / 2,
      );
      if (!el.contains(hit)) problems.push(`covered: ${label(el)}`);
    }

  if (document.activeElement instanceof HTMLElement)
    document.activeElement.blur();
  if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
  scrolling.scrollTop = scrollTop;
  await expect(problems.join("\n")).toBe("");
}

const checkLobby = (root: Element) => {
  const { children } = root.querySelector("main")!;
  return checkPage(children[0]!, children[1]!);
};

const checkWarning = (root: HTMLElement) => {
  const { children } = within(root).getByRole("dialog");
  // The first child is the scrim.
  return checkPage(children[1]!, children[2]!);
};

const openMoreOptions = (root: HTMLElement) =>
  userEvent.click(within(root).getByText("Mais opções"));

const meta = {
  title: "Screens/Lobby",
  component: LobbyScreen,
  parameters: {
    layout: "fullscreen",
    // Small windows, next to the sizes in .storybook/preview.ts.
    viewport: {
      options: Object.fromEntries(
        [
          [683, 512],
          [960, 600],
        ].map(([width, height]) => [
          `${width}x${height}`,
          {
            name: `${width}×${height}`,
            styles: { width: `${width}px`, height: `${height}px` },
            type: "desktop",
          },
        ]),
      ),
    },
  },
  args: { state: lobby([]), dispatch: fn() },
  play: ({ canvasElement }) => checkLobby(canvasElement),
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
    await openMoreOptions(canvasElement);
    await checkLobby(canvasElement);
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
    await checkWarning(canvasElement);
  },
};

/** Reduces every action, so the whole lobby can be played up to the start. */
export const Live: Story = {
  render: function Render(args) {
    const [state, setState] = useState(args.state);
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
    // The name is its own element, so "começa" alone is the bar's text.
    await expect(canvas.getByText("começa")).toHaveTextContent("Bia começa");
    await checkLobby(canvasElement);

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

/** The longest content, in a window of this size. */
const pageAt = (size: string): Story => ({
  args: {
    state: lobby(
      [
        "M".repeat(80),
        "Maria Eduarda Albuquerque",
        "João Pedro de Oliveira Santos",
        "Ana Carolina Vasconcelos de Albuquerque",
        "Guilherme Henrique Figueiredo",
        "Maria Fernanda Cavalcanti",
        "Pedro Henrique Wanderley",
        "Luiz Felipe Nascimento",
      ],
      { screenMode: "split", shop: true },
    ),
  },
  globals: { viewport: { value: size, isRotated: false } },
  play: async ({ canvasElement }) => {
    await openMoreOptions(canvasElement);
    await checkLobby(canvasElement);
  },
});

export const Page1024x768: Story = pageAt("1024x768");
export const Page1440x900: Story = pageAt("1440x900");
export const Page2560x1080: Story = pageAt("2560x1080");

/** The narrowest window with the panels side by side. */
export const Page960x600: Story = pageAt("960x600");
/** 1024x768 at 150% zoom: stacked. */
export const Page683x512: Story = pageAt("683x512");

/** The bar's longest text. */
export const OnePlayer683x512: Story = {
  args: OnePlayer.args,
  globals: pageAt("683x512").globals,
};

/** Arrow keys take the last player to the top, and the page follows. */
export const KeyboardMove683x512: Story = {
  ...pageAt("683x512"),
  render: Live.render,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const handle = () =>
      canvas.getByRole("button", { name: "Arrastar Luiz Felipe Nascimento" });
    handle().focus();
    for (let i = 0; i < 7; i++) {
      await userEvent.keyboard("{ArrowUp}");
      await expect(handle()).toHaveFocus();
      const { top, bottom } = handle().getBoundingClientRect();
      const [scroll] = canvasElement.querySelector("main")!.children;
      const room = scroll!.getBoundingClientRect();
      await expect(top).toBeGreaterThanOrEqual(room.top - 1);
      await expect(bottom).toBeLessThanOrEqual(room.bottom + 1);
    }
    await expect(
      canvas.getByRole("textbox", { name: "Nome do jogador 1" }),
    ).toHaveValue("Luiz Felipe Nascimento");
    await checkLobby(canvasElement);
  },
};

export const SplitWarning683x512: Story = {
  ...pageAt("683x512"),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const start = canvas.getByRole("button", { name: "Começar" });
    await userEvent.click(start);
    await userEvent.keyboard("{Escape}");
    await expect(canvas.queryByRole("dialog")).toBeNull();

    await userEvent.click(start);
    await userEvent.keyboard("{Enter}");
    await expect(args.dispatch).toHaveBeenCalledWith({ type: "createGame" });
    await checkWarning(canvasElement);
  },
};
