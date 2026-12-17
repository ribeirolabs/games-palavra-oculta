import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect } from "storybook/test";
import { useShortcuts } from "./useShortcuts";

const COMBOS = [
  "A",
  "Space",
  "Escape",
  "Ctrl+Z",
  "Shift+ArrowRight",
  "Shift+Enter",
  "Shift+Backspace",
];

function Log({ entries }: { entries: string[] }) {
  return (
    <ol aria-label="Handled" className="list-decimal pl-6">
      {entries.map((entry, i) => (
        <li key={i}>{entry}</li>
      ))}
    </ol>
  );
}

function Demo() {
  const [log, setLog] = useState<string[]>([]);
  useShortcuts(
    Object.fromEntries(
      COMBOS.map((combo) => [combo, () => setLog((l) => [...l, combo])]),
    ),
  );
  return (
    <div className="flex flex-col gap-2">
      <input aria-label="Text" className="border px-2" />
      <Log entries={log} />
    </div>
  );
}

function Child({ onEscape }: { onEscape: () => void }) {
  useShortcuts({ Escape: onEscape }, { capture: true });
  return <p>Child mounted</p>;
}

function NestedDemo() {
  const [log, setLog] = useState<string[]>([]);
  const [child, setChild] = useState(false);
  useShortcuts({ Escape: () => setLog((l) => [...l, "Escape (parent)"]) });
  return (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={() => setChild(true)}>
        Mount child
      </button>
      {child && (
        <Child onEscape={() => setLog((l) => [...l, "Escape (child)"])} />
      )}
      <Log entries={log} />
    </div>
  );
}

const meta = {
  title: "Hooks/useShortcuts",
  component: Demo,
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Handled: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.keyboard(
      "a[Space]{Escape}{Control>}z{/Control}" +
        "{Shift>}{ArrowRight}{Enter}{Backspace}{/Shift}",
    );
    const items = canvas.queryAllByRole("listitem");
    await expect(items.map((li) => li.textContent)).toEqual(COMBOS);
  },
};

export const IgnoredInsideAnInput: Story = {
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByLabelText("Text");
    await userEvent.click(input);
    await userEvent.keyboard("a b{Escape}");
    await expect(input).toHaveValue("a b");
    await expect(canvas.queryAllByRole("listitem")).toHaveLength(0);
  },
};

export const UnmappedAndRepeatedKeys: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.keyboard("b{a>3/}");
    const items = canvas.queryAllByRole("listitem");
    await expect(items.map((li) => li.textContent)).toEqual(["A"]);
  },
};

export const Nested: Story = {
  render: () => <NestedDemo />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Mount child" }));
    await userEvent.keyboard("{Escape}");
    const items = canvas.queryAllByRole("listitem");
    await expect(items.map((li) => li.textContent)).toEqual(["Escape (child)"]);
  },
};
