import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactNode } from "react";
import { expect, fn } from "storybook/test";

import type { CardId } from "../../engine/types";
import { Card, type CardFace } from "./Card";

const up = (card: CardId, roundsLeft: number | null = null): CardFace => ({
  faceDown: false,
  card,
  roundsLeft,
});

const rows: { title: string; cards: CardId[] }[] = [
  {
    title: "Ataque",
    cards: [
      "block",
      "toll",
      "banned-letter",
      "pressure",
      "card-steal",
      "curse",
    ],
  },
  { title: "Reação", cards: ["cut-in"] },
  { title: "Defesa", cards: ["shield", "deflect", "reverse", "capture"] },
  {
    title: "Vantagem",
    cards: [
      "double",
      "x-ray",
      "second-chance",
      "extra-life",
      "all-or-nothing",
      "remove-1-letter",
      "remove-3-letters",
    ],
  },
];

const sizes = ["row", "mini", "hand", "detail"] as const;

function Labeled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3">
      {children}
      <span className="font-mono text-xs text-iron-440">{label}</span>
    </div>
  );
}

const meta = {
  title: "Components/Card",
  component: Card,
  args: { card: up("block") },
  parameters: { layout: "padded" },
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

export const AllCards: Story = {
  render: () => (
    <div className="flex flex-col gap-12 p-8">
      {rows.map((row) => (
        <section key={row.title} className="flex flex-col gap-3.5">
          <h2 className="font-title text-4xl text-cream-300">{row.title}</h2>
          <div className="flex gap-7">
            {row.cards.map((id) => (
              <Labeled key={id} label={id}>
                <Card card={up(id)} />
              </Labeled>
            ))}
          </div>
        </section>
      ))}
      <section className="flex flex-col items-start gap-3.5">
        <h2 className="font-title text-4xl text-cream-300">Defesa virada</h2>
        <Labeled label="faceDown">
          <Card card={{ faceDown: true }} />
        </Labeled>
      </section>
    </div>
  ),
};

export const Backs: Story = {
  render: () => (
    <div className="flex gap-7 p-8">
      {(["defense", "common", "uncommon", "rare"] as const).map((back) => (
        <Labeled key={back} label={back}>
          <Card card={{ faceDown: true, back }} />
        </Labeled>
      ))}
    </div>
  ),
};

export const FaceDown: Story = {
  render: () => (
    <div className="flex items-end gap-10 p-8">
      {sizes.map((size) => (
        <Labeled key={size} label={size}>
          <Card card={{ faceDown: true }} size={size} />
        </Labeled>
      ))}
      <Labeled label="rare back · detail">
        <Card card={{ faceDown: true, back: "rare" }} size="detail" />
      </Labeled>
    </div>
  ),
};

export const Sizes: Story = {
  render: () => (
    <div className="flex flex-col gap-10 p-8">
      {(["block", "toll", "cut-in"] as const).map((id) => (
        <div key={id} className="flex items-end gap-10">
          {sizes.map((size) => (
            <Labeled key={size} label={`${id} · ${size}`}>
              <Card card={up(id)} size={size} />
            </Labeled>
          ))}
        </div>
      ))}
    </div>
  ),
};

export const Detail: Story = {
  render: () => (
    <div className="flex gap-10 p-8">
      {(["x-ray", "second-chance", "cut-in"] as const).map((id) => (
        <Labeled key={id} label={`${id} · zoom 1.5`}>
          <Card card={up(id)} size="detail" className="[zoom:1.5]" />
        </Labeled>
      ))}
    </div>
  ),
};

export const Expiring: Story = {
  render: () => (
    <div className="flex flex-col gap-12 p-8">
      {sizes.map((size) => (
        <div key={size} className="flex items-end gap-10">
          {[3, 2, 1].map((left) => (
            <Labeled key={left} label={`${size} · ${left} left`}>
              <Card card={up("all-or-nothing", left)} size={size} />
            </Labeled>
          ))}
        </div>
      ))}
    </div>
  ),
};

export const Disabled: Story = {
  render: () => (
    <div className="flex items-end gap-10 p-8">
      <Labeled label="out of the round">
        <div className="flex h-24 items-center gap-1 rounded-xl border border-ink bg-ink px-1.5 shadow-well-out">
          {(["double", "block", "shield"] as const).map((id) => (
            <Card key={id} card={up(id)} size="mini" disabled />
          ))}
        </div>
      </Labeled>
      <Labeled label="hand">
        <Card card={up("curse")} disabled />
      </Labeled>
      <Labeled label="rare hand">
        <Card card={up("toll", 2)} disabled />
      </Labeled>
    </div>
  ),
};

export const Clickable: Story = {
  args: { card: up("double"), onClick: fn() },
};

/** The admin's player rows: every card, the backs, rare with pips, and out of the round. */
export const Row: Story = {
  render: () => (
    <div className="flex flex-col gap-4 bg-iron-910 p-8">
      {rows.map((row) => (
        <div key={row.title} className="flex gap-2">
          {row.cards.map((id) => (
            <Card key={id} card={up(id)} size="row" />
          ))}
        </div>
      ))}
      <div className="flex gap-2">
        <Card card={{ faceDown: true }} size="row" />
        <Card card={up("toll", 3)} size="row" />
        <Card card={up("x-ray", 2)} size="row" />
        <Card card={up("cut-in", 1)} size="row" onClick={fn()} />
      </div>
      <div className="flex gap-2">
        <Card card={{ faceDown: true }} size="row" disabled />
        <Card card={up("toll", 1)} size="row" disabled />
        <Card card={up("double")} size="row" disabled />
      </div>
    </div>
  ),
};

/** The hand of the admin's turn, in the narrowest column and stacked: every card, rare with pips, the backs, and not playable here. */
export const Panel: Story = {
  render: () => (
    <div className="flex flex-col gap-6 p-8">
      {[83, 108, 206].map((width) => (
        <div
          key={width}
          className="grid gap-2.5"
          style={{ gridTemplateColumns: `repeat(6, ${width}px)` }}
        >
          {rows
            .flatMap((row) => row.cards)
            .map((id) => (
              <Card key={id} card={up(id)} size="panel" />
            ))}
          {[3, 2, 1].map((left) => (
            <Card key={left} card={up("remove-3-letters", left)} size="panel" />
          ))}
          <Card card={{ faceDown: true }} size="panel" onClick={fn()} />
          <Card card={{ faceDown: true, back: "common" }} size="panel" />
          <Card card={{ faceDown: true, back: "uncommon" }} size="panel" />
          <Card card={{ faceDown: true, back: "rare" }} size="panel" />
          <Card card={up("double")} size="panel" disabled />
          <Card card={up("toll", 1)} size="panel" disabled />
        </div>
      ))}
    </div>
  ),
  // Every name fits under its medallion.
  play: async ({ canvasElement }) => {
    await document.fonts.ready;
    const labels = canvasElement.querySelectorAll(".font-bold");
    await expect(labels.length).toBeGreaterThan(60);
    for (const label of labels) {
      await expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth);
      await expect(label.scrollHeight).toBeLessThanOrEqual(label.clientHeight);
    }
  },
};

/** One of four places: the stage's card is drawn smaller with a bigger name, the panel's has a smaller one. */
export const Narrow: Story = {
  render: () => (
    <div className="flex items-start gap-3 p-8">
      {(["second-chance", "remove-3-letters"] as const).map((id) => (
        <Card
          key={id}
          card={up(id, 2)}
          size="hand"
          narrow
          className="[zoom:.6975]"
        />
      ))}
      {(["second-chance", "remove-3-letters"] as const).map((id) => (
        <div key={id} className="w-16">
          <Card card={up(id, 2)} size="panel" narrow />
        </div>
      ))}
    </div>
  ),
  // Every name takes two lines and stays in its card.
  play: async ({ canvasElement }) => {
    await document.fonts.ready;
    const names = canvasElement.querySelectorAll('[data-part="card-name"]');
    await expect(names).toHaveLength(4);
    for (const name of names) {
      const text = document.createRange();
      text.selectNodeContents(name);
      const lines = new Set([...text.getClientRects()].map((r) => r.top));
      await expect(lines.size).toBe(2);
      await expect(name.scrollWidth).toBeLessThanOrEqual(name.clientWidth);
      // As drawn, the stage's two lines are 2 px taller than the name's box
      const card = name.closest('[role="group"]')!.getBoundingClientRect();
      await expect(text.getBoundingClientRect().bottom).toBeLessThan(
        card.bottom,
      );
    }
  },
};

export const FullHandMini: Story = {
  render: () => (
    <div className="flex h-24 items-center gap-1 rounded-xl border border-ink bg-iron-910 px-1.5 shadow-well">
      <Card card={{ faceDown: true }} size="mini" />
      <Card card={up("cut-in", 2)} size="mini" />
      <Card card={up("double")} size="mini" />
    </div>
  ),
};
