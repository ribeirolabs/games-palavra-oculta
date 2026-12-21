import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState, type CSSProperties, type ReactNode } from "react";

import { AnimationLayer } from "../animations";
import PodiumAnimation from "../animations/anim-podium";
import { podiumSteps } from "../animations/anim-podium.timing";
import { StartupIntro } from "../animations/anim-startup";
import { Podium } from "../components/Podium/Podium";
import { Shop } from "../components/Shop/Shop";
import { Stage } from "../components/Stage/Stage";
import { Startup } from "../components/Startup/Startup";
import type { HeldCard } from "../engine/types";
import { publicView } from "../engine/view";
import { makePlayer, makeState } from "../fixtures";
import "./try.css";

// Experiment, not for merge: the labels are for the owner, not game text.

function Pick({ on, onClick, children }: PickProps) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`cursor-pointer rounded-md px-3 py-1.5 font-ui text-sm ${on ? "bg-gold-260 text-ink" : "bg-iron-780 text-cream-130"}`}
    >
      {children}
    </button>
  );
}
interface PickProps {
  on?: boolean;
  onClick: () => void;
  children: ReactNode;
}

/** The buttons sit above the screen, so they never cover it. */
function Screen({ bar, children }: { bar: ReactNode; children: ReactNode }) {
  return (
    <div className="flex h-screen flex-col bg-ink">
      <div className="flex flex-wrap items-center gap-2 p-2">{bar}</div>
      <main className="relative min-h-0 flex-1 texture-stone">{children}</main>
    </div>
  );
}

const Label = ({ children }: { children: ReactNode }) => (
  <span className="ml-3 font-ui text-sm text-brass-305 first:ml-0">
    {children}
  </span>
);

/** An attribute that is there only when on. */
const flag = (on: boolean) => (on ? "" : undefined);

/** When the motion starts to grow, in seconds. */
const growAfter = (seconds: number) =>
  ({ "--try-delay": `${seconds}s` }) as CSSProperties;

const cardMoves = [
  ["still", "Parada"],
  ["tilt", "Inclina (3D)"],
  ["float", "Flutua"],
] as const;
type CardMove = (typeof cardMoves)[number][0];

function TitleScreen() {
  const [hero, setHero] = useState<CardMove>("tilt");
  const [light, setLight] = useState(true);
  const [backs, setBacks] = useState(true);
  const [mode, setMode] = useState<"tv" | "notebook">("tv");
  const [intro, setIntro] = useState(0);
  const View = intro ? StartupIntro : Startup;
  return (
    <Screen
      bar={
        <>
          <Label>Carta</Label>
          {cardMoves.map(([key, name]) => (
            <Pick key={key} on={hero === key} onClick={() => setHero(key)}>
              {name}
            </Pick>
          ))}
          <Label>Mais</Label>
          <Pick on={light} onClick={() => setLight(!light)}>
            Reflexo
          </Pick>
          <Pick on={backs} onClick={() => setBacks(!backs)}>
            Cartas de trás
          </Pick>
          <Label>Tela</Label>
          <Pick on={mode === "tv"} onClick={() => setMode("tv")}>
            TV
          </Pick>
          <Pick on={mode === "notebook"} onClick={() => setMode("notebook")}>
            Notebook
          </Pick>
          <Pick onClick={() => setIntro(intro + 1)}>Ver com a entrada</Pick>
        </>
      }
    >
      <div
        key={`${intro}-${mode}`}
        data-try=""
        data-hero={hero}
        data-light={flag(light)}
        data-backs={flag(backs)}
        className="absolute inset-0"
        // The intro's last move ends at 4 s.
        style={growAfter(intro ? 4 : 0)}
      >
        <View mode={mode} onPlay={() => {}} />
      </div>
    </Screen>
  );
}

const results = {
  one: [52, 41, 33, 27, 19],
  tie: [52, 52, 33, 27, 19],
  eight: [52, 41, 38, 33, 27, 19, 12, 0],
};
const names = ["Nina", "Bia", "Rui", "Leo", "Davi", "Lia", "Teca", "Gui"];

function Winner() {
  const [light, setLight] = useState(true);
  const [glow, setGlow] = useState(true);
  const [rays, setRays] = useState(false);
  const [result, setResult] = useState<keyof typeof results>("one");
  const [intro, setIntro] = useState(0);
  const [playing, setPlaying] = useState(false);
  const scores = results[result];
  const winners = names.filter((_, i) => scores[i] === scores[0]);
  const view = publicView(
    makeState({
      phase: { kind: "podium", winners },
      players: scores.map((score, i) => makePlayer(names[i]!, { score })),
    }),
  );
  const show = (key: keyof typeof results) => {
    setResult(key);
    setIntro(0);
    setPlaying(false);
  };
  return (
    <Screen
      bar={
        <>
          <Label>Vencedor</Label>
          <Pick on={light} onClick={() => setLight(!light)}>
            Reflexo
          </Pick>
          <Pick on={glow} onClick={() => setGlow(!glow)}>
            Brilho
          </Pick>
          <Pick on={rays} onClick={() => setRays(!rays)}>
            Raios giram
          </Pick>
          <Label>Resultado</Label>
          <Pick on={result === "one"} onClick={() => show("one")}>
            Um vencedor
          </Pick>
          <Pick on={result === "tie"} onClick={() => show("tie")}>
            Empate
          </Pick>
          <Pick on={result === "eight"} onClick={() => show("eight")}>
            8 jogadores
          </Pick>
          <Pick
            onClick={() => {
              setIntro(intro + 1);
              setPlaying(true);
            }}
          >
            Ver com a entrada
          </Pick>
        </>
      }
    >
      <div
        key={`${intro}-${result}`}
        data-try=""
        data-light={flag(light)}
        data-glow={flag(glow)}
        data-rays={flag(rays)}
        className="absolute inset-0"
        style={growAfter(intro ? podiumSteps(scores).length : 0)}
      >
        <Stage
          players={null}
          word={null}
          info={null}
          footer={null}
          overlay={<Podium players={view.players} />}
        />
        <AnimationLayer>
          {playing && (
            <PodiumAnimation
              event={{ id: 1, kind: "podium", winners }}
              view={view}
              onDone={() => setPlaying(false)}
            />
          )}
        </AnimationLayer>
      </div>
    </Screen>
  );
}

const up = (card: HeldCard["card"]): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft: null,
});

function ForSale() {
  const [offers, setOffers] = useState<CardMove>("tilt");
  const [glow, setGlow] = useState(true);
  const [score, setScore] = useState(17);
  const [choosing, setChoosing] = useState(false);
  const hand = [up("block"), up("double")];
  if (choosing) hand.push(up("x-ray"));
  const player = publicView(
    makeState({ players: [makePlayer("p", { name: "Nina", score, hand })] }),
  ).players[0]!;
  return (
    <Screen
      bar={
        <>
          <Label>Cartas à venda</Label>
          {cardMoves.map(([key, name]) => (
            <Pick key={key} on={offers === key} onClick={() => setOffers(key)}>
              {name}
            </Pick>
          ))}
          <Pick on={glow} onClick={() => setGlow(!glow)}>
            Brilho na Rara
          </Pick>
          <Label>Pontos</Label>
          {[17, 6, 3].map((n) => (
            <Pick key={n} on={score === n} onClick={() => setScore(n)}>
              {n}
            </Pick>
          ))}
          <Pick on={choosing} onClick={() => setChoosing(!choosing)}>
            Escolhendo qual sai
          </Pick>
        </>
      }
    >
      <div
        data-try=""
        data-offers={offers}
        data-discard=""
        data-glow={flag(glow)}
        className="absolute inset-0"
      >
        <Stage
          players={null}
          word={null}
          info={null}
          footer={null}
          overlay={
            <Shop
              player={player}
              prices={makeState().settings.shopPrices}
              option={choosing ? "defense" : null}
              timer={{
                id: "1",
                kind: "shop",
                owner: null,
                durationMs: 15_000,
                endsAt: 12_000,
                remainingMs: 12_000,
              }}
              now={0}
            />
          }
        />
      </div>
    </Screen>
  );
}

const meta = {
  title: "Experiments/Idle screens",
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Title: Story = { render: () => <TitleScreen /> };
export const PodiumWinner: Story = { render: () => <Winner /> };
export const ShopCards: Story = { render: () => <ForSale /> };
