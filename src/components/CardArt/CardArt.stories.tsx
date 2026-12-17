import type { Meta, StoryObj } from "@storybook/react-vite";
import type { CSSProperties, ReactNode } from "react";

import type { CardId, ShopOption } from "../../engine/types";
import {
  CardArt,
  CardBackArt,
  CardHatch,
  QuestionMark,
  RareFrame,
} from "./CardArt";

// Display values from docs/design for this story only; the theme tokens come later.
const colors = {
  page: "#121414",
  label: "#d8d1c0",
  attack: "#e9e3e0",
  reaction: "#d9e5ee",
  defense: "#bdc3c2",
  advantage: "#f1ebdc",
  rareFrame: "#d3c193",
  gold: "#f0d48a",
  startupCard: "#151817",
  tiltedBack: "#1f2322",
  tiltedMark: "#343d3b",
};

const rows: { color: string; cards: CardId[] }[] = [
  {
    color: colors.attack,
    cards: [
      "block",
      "toll",
      "banned-letter",
      "pressure",
      "card-steal",
      "curse",
    ],
  },
  { color: colors.reaction, cards: ["cut-in"] },
  { color: colors.defense, cards: ["shield", "deflect", "reverse", "capture"] },
  {
    color: colors.advantage,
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

const backs: {
  back: ShopOption;
  mark: string;
  hatch?: { color: string; className: string };
}[] = [
  {
    back: "defense",
    mark: colors.defense,
    hatch: { color: "#8b9794", className: "opacity-30" },
  },
  {
    back: "common",
    mark: "#d8d1c0",
    hatch: { color: "#b5b0a4", className: "opacity-20" },
  },
  {
    back: "uncommon",
    mark: "#e3cf9b",
    hatch: { color: "#d9b866", className: "opacity-20" },
  },
  { back: "rare", mark: colors.gold },
];

const page: CSSProperties = {
  background: colors.page,
  color: colors.label,
  padding: 32,
  display: "flex",
  flexDirection: "column",
  gap: 24,
  fontFamily: "monospace",
  fontSize: 12,
};

const oval: CSSProperties = {
  width: 106,
  height: 128,
  borderRadius: 53,
  background: "linear-gradient(rgba(0,0,0,.26), rgba(0,0,0,.46)), #3a3532",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};

const cardBox: CSSProperties = {
  position: "relative",
  width: 172,
  height: 238,
  borderRadius: 16,
  overflow: "hidden",
  background: "#2b2f2e",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};

function Labeled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 8,
      }}
    >
      {children}
      <span>{label}</span>
    </div>
  );
}

const meta = {
  title: "Components/CardArt",
  component: CardArt,
  args: { card: "block" },
} satisfies Meta<typeof CardArt>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Cards: Story = {
  render: () => (
    <div style={page}>
      {rows.map((row) => (
        <div key={row.cards[0]} style={{ display: "flex", gap: 20 }}>
          {row.cards.map((card) => (
            <Labeled key={card} label={card}>
              <div style={{ ...oval, color: row.color }}>
                <CardArt card={card} className="size-19" />
              </div>
            </Labeled>
          ))}
        </div>
      ))}
    </div>
  ),
};

export const Backs: Story = {
  render: () => (
    <div style={{ ...page, flexDirection: "row" }}>
      {backs.map(({ back, mark, hatch }) => (
        <Labeled key={back} label={back}>
          <div style={cardBox}>
            {hatch && (
              <div style={{ color: hatch.color }}>
                <CardHatch
                  className={`absolute inset-0 size-full ${hatch.className}`}
                />
              </div>
            )}
            <div style={{ color: mark }}>
              <CardBackArt back={back} className="relative size-19" />
            </div>
          </div>
        </Labeled>
      ))}
    </div>
  ),
};

export const Rare: Story = {
  name: "RareFrame",
  render: () => (
    <div style={page}>
      <div style={{ ...cardBox, color: colors.rareFrame }}>
        <RareFrame className="absolute inset-0 size-full" />
      </div>
    </div>
  ),
};

export const Question: Story = {
  name: "QuestionMark",
  render: () => (
    <div style={{ ...page, flexDirection: "row" }}>
      <Labeled label="startup card">
        <div
          style={{
            background: colors.startupCard,
            color: colors.gold,
            padding: 24,
            borderRadius: 16,
          }}
        >
          <QuestionMark className="h-39 w-25" />
        </div>
      </Labeled>
      <Labeled label="tilted back">
        <div
          style={{
            background: colors.tiltedBack,
            color: colors.tiltedMark,
            padding: 24,
            borderRadius: 16,
          }}
        >
          <QuestionMark className="h-39 w-25" />
        </div>
      </Labeled>
    </div>
  ),
};

export const Sizes: Story = {
  render: () => (
    <div
      style={{
        ...page,
        flexDirection: "row",
        alignItems: "flex-end",
        color: colors.attack,
      }}
    >
      <Labeled label="34 px">
        <CardArt card="curse" className="size-8.5" />
      </Labeled>
      <Labeled label="76 px">
        <CardArt card="curse" className="size-19" />
      </Labeled>
      <Labeled label="140 px">
        <CardArt card="curse" className="size-35" />
      </Labeled>
    </div>
  ),
};
