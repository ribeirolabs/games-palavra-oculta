import type { Meta, StoryObj } from "@storybook/react-vite";
import indexCss from "../index.css?raw";
import colorsCss from "./colors.css?raw";
import shadowsCss from "./shadows.css?raw";

type Token = { name: string; value: string; note?: string };

// Reads every `--name: value; /* note */` line, so the story never repeats the token list.
function readTokens(css: string, prefix: string): Token[] {
  return [
    ...css.matchAll(/--([\w-]+):\s*([^;]+);(?:[ \t]*\/\*\s*(.*?)\s*\*\/)?/g),
  ]
    .filter(([, name]) => name!.startsWith(prefix))
    .map(([, name, value, note]) => ({
      name: name!,
      value: value!.replace(/\s+/g, " ").trim(),
      note,
    }));
}

// A theme drop shadow can have several layers, and drop-shadow() takes one.
const dropShadowFilter = (value: string) =>
  value
    .split(/,(?![^(]*\))/)
    .map((layer) => `drop-shadow(${layer.trim()})`)
    .join(" ");

function TokenLabel({ token }: { token: Token }) {
  return (
    <div className="min-w-0 text-xs">
      <div className="font-bold text-cream-100">{token.name}</div>
      <div className="break-words text-brass-300">{token.value}</div>
      {token.note && <div className="text-iron-480">{token.note}</div>}
    </div>
  );
}

function ColorList() {
  // The family is the part of the name before the last "-": iron-200 is iron.
  const families = new Map<string, Token[]>();
  for (const token of readTokens(colorsCss, "color-")) {
    const family = token.name.slice("color-".length).replace(/-[^-]+$/, "");
    families.set(family, [...(families.get(family) ?? []), token]);
  }
  return (
    <div className="flex flex-col gap-6">
      {[...families].map(([family, tokens]) => (
        <section key={family}>
          <h2 className="mb-2 font-title text-lg text-gold-260">{family}</h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-3">
            {tokens.map((token) => (
              <div key={token.name} className="flex items-center gap-2">
                <div
                  className="size-10 flex-none rounded ring-1 ring-ink"
                  style={{ background: `var(--${token.name})` }}
                />
                <TokenLabel token={token} />
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function ShadowList() {
  const box = readTokens(shadowsCss, "shadow-");
  const text = readTokens(shadowsCss, "text-shadow-");
  const drop = readTokens(shadowsCss, "drop-shadow-");
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-x-6 gap-y-10">
      {box.map((token) => (
        <div key={token.name} className="flex flex-col gap-3">
          <div
            className="h-20 rounded-xl bg-iron-855"
            style={{ boxShadow: `var(--${token.name})` }}
          />
          <TokenLabel token={token} />
        </div>
      ))}
      {text.map((token) => (
        <div key={token.name} className="flex flex-col gap-3">
          <div
            className="font-title text-5xl text-cream-100"
            style={{ textShadow: `var(--${token.name})` }}
          >
            Palavra
          </div>
          <TokenLabel token={token} />
        </div>
      ))}
      {drop.map((token) => (
        <div key={token.name} className="flex flex-col gap-3">
          <div
            className="font-title text-5xl text-gold-260"
            style={{ filter: dropShadowFilter(token.value) }}
          >
            Oculta
          </div>
          <TokenLabel token={token} />
        </div>
      ))}
    </div>
  );
}

function FontList() {
  return (
    <div className="flex flex-col gap-6">
      {readTokens(indexCss, "font-").map((token) => (
        <div key={token.name}>
          <div
            className="text-4xl text-cream-100"
            style={{ fontFamily: `var(--${token.name})` }}
          >
            Palavra Oculta 0123456789 ÁÉÇÃ
          </div>
          <TokenLabel token={token} />
        </div>
      ))}
    </div>
  );
}

function TextureList() {
  return (
    <div className="grid grid-cols-3 gap-6">
      <figure className="flex flex-col gap-2">
        <div className="size-64 texture-stone ring-2 ring-ink" />
        <figcaption className="text-xs">texture-stone</figcaption>
      </figure>
      <figure className="flex flex-col gap-2">
        <div className="size-64 bg-wood-880 ring-2 ring-ink">
          <div className="size-full texture-rays [--rays-alpha:.16]" />
        </div>
        <figcaption className="text-xs">
          texture-rays [--rays-alpha:.16]
        </figcaption>
      </figure>
      <figure className="flex flex-col gap-2">
        <div className="size-64 bg-wood-880 ring-2 ring-ink">
          <div className="size-full texture-rays [--rays-alpha:.28]" />
        </div>
        <figcaption className="text-xs">
          texture-rays [--rays-alpha:.28]
        </figcaption>
      </figure>
      <figure className="flex flex-col gap-2">
        <div className="size-64 texture-panel ring-2 ring-ink" />
        <figcaption className="text-xs">texture-panel</figcaption>
      </figure>
      <figure className="flex flex-col gap-2">
        <div className="size-64 texture-wood ring-2 ring-ink" />
        <figcaption className="text-xs">texture-wood</figcaption>
      </figure>
      <figure className="flex flex-col gap-2">
        <div className="size-64 texture-wood ring-2 ring-ink [--wood-stop:85%] [--wood-to:var(--color-price-text)] [--wood-y:30%]" />
        <figcaption className="text-xs">
          texture-wood [--wood-y:30%] [--wood-stop:85%] [--wood-to:price-text]
        </figcaption>
      </figure>
    </div>
  );
}

const meta = {
  title: "Theme",
  parameters: { layout: "padded" },
} satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

export const Colors: Story = { render: () => <ColorList /> };
export const Shadows: Story = { render: () => <ShadowList /> };
export const Fonts: Story = { render: () => <FontList /> };
export const Textures: Story = { render: () => <TextureList /> };
