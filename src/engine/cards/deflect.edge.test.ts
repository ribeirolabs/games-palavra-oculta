import { describe, expect, it } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { startTimer } from "../timer";
import type {
  Action,
  ActionInput,
  ActiveEffect,
  CardId,
  GameState,
  HeldCard,
  PlayerId,
} from "../types";
import { hostView } from "../view";
import { getCard } from "./index";

// Deflect against the real attack and defense cards, through `reduce` only.
// Ana plays the attack from her hand at 1000, on her 60 s turn timer from 0.

const act = (state: GameState, action: ActionInput, now = 2000) =>
  reduce(state, { ...action, now, seed: 1 } as Action);

const up = (card: CardId): HeldCard => ({ ...toHeldCard(card), faceUp: true });

function table(
  options: {
    players?: PlayerId[];
    hands?: Partial<Record<PlayerId, HeldCard[]>>;
    out?: PlayerId[];
    effects?: ActiveEffect[];
  } = {},
): GameState {
  const hands = options.hands ?? {};
  const state = makeState({
    players: (options.players ?? ["ana", "bruno", "carla", "dora"]).map((id) =>
      makePlayer(id, {
        hand: hands[id] ?? [],
        out: options.out?.includes(id) ?? false,
      }),
    ),
    effects: options.effects ?? [],
    nextId: 100,
  });
  return startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
}

/** Ana aims `card` at `target` at 1000. */
const attack = (state: GameState, card: CardId, target: PlayerId = "bruno") =>
  act(
    act(state, { type: "playCard", player: "ana", card }, 1000),
    { type: "chooseTarget", target },
    1000,
  );

const deflect = (state: GameState, now = 2000) =>
  act(state, { type: "playDefense", card: "deflect" }, now);
const defend = (state: GameState, card: CardId, now = 2000) =>
  act(state, { type: "playDefense", card } as ActionInput, now);
const redirect = (state: GameState, target: PlayerId, now = 3000) =>
  act(state, { type: "chooseRedirectTarget", target }, now);
const pass = (state: GameState) =>
  act(state, { type: "passTurn" }, state.turnTimer?.endsAt ?? 0);

const effect = (
  card: CardId,
  from: PlayerId,
  on: PlayerId,
  spent = false,
): ActiveEffect => ({ id: 90, card, from, on, sinceRound: 1, spent });

const effectsOf = (state: GameState) =>
  state.effects.map(({ card, from, on }) => ({ card, from, on }));
const handOf = (state: GameState, id: PlayerId) =>
  state.players.find((p) => p.id === id)!.hand;
const cardsOf = (state: GameState, id: PlayerId) =>
  handOf(state, id).map((h) => h.card);
const nobodyHolds = (state: GameState, card: CardId) =>
  state.players.every((p) => p.hand.every((h) => h.card !== card));

/** Ana holds `card`, bruno a Deflect, carla and dora what `hands` says. */
const withDeflect = (
  card: CardId,
  hands: Partial<Record<PlayerId, HeldCard[]>> = {},
  options: Omit<Parameters<typeof table>[0] & object, "hands"> = {},
) =>
  table({
    ...options,
    hands: { ana: [up(card)], bruno: [toHeldCard("deflect")], ...hands },
  });

describe("deflect edge cases", () => {
  it.each(["block", "curse", "toll"] as const)(
    "a deflected %s lands on the new target as if the deflector had played it",
    (card) => {
      const s = redirect(deflect(attack(withDeflect(card), card)), "carla");
      expect(s.phase).toEqual({ kind: "turn" });
      expect(effectsOf(s)).toEqual([{ card, from: "bruno", on: "carla" }]);
      expect(s.turn?.player).toBe("ana");
      expect(s.pauseReasons).not.toContain("reaction");
      expect(nobodyHolds(s, card)).toBe(true);
    },
  );

  it("a deflected Toll pays the deflector, not the original attacker, when the new target guesses the word", () => {
    const hit = redirect(deflect(attack(withDeflect("toll"), "toll")), "carla");
    const carla = pass(pass(hit));
    expect(carla.turn?.player).toBe("carla");
    const s = act(carla, { type: "guessWord", guess: "pão de queijo" }, 200000);
    // 11 hidden letters: 22 points, half to the Toll player.
    const score = (id: PlayerId) => s.players.find((p) => p.id === id)!.score;
    expect([score("ana"), score("bruno"), score("carla")]).toEqual([0, 11, 11]);
  });

  it("a deflected Curse makes the new target's next correct letter score nothing", () => {
    const hit = redirect(
      deflect(attack(withDeflect("curse"), "curse")),
      "carla",
    );
    const carla = pass(pass(hit));
    const s = act(carla, { type: "callLetter", letter: "E" }, 200000);
    const player = s.players.find((p) => p.id === "carla")!;
    expect(player.score).toBe(0);
    expect(player.streak).toBe(1);
    expect(s.effects).toEqual([]);
  });

  it("a Toll can't be deflected onto a player who is out", () => {
    const s = deflect(
      attack(withDeflect("toll", {}, { out: ["carla"] }), "toll"),
    );
    expect(hostView(s).targets).toEqual(["dora"]);
    expect(redirect(s, "carla")).toBe(s);
  });

  it.each(["block", "curse"] as const)(
    "a deflected %s can go to a player who is out",
    (card) => {
      const s = deflect(
        attack(withDeflect(card, {}, { out: ["carla"] }), card),
      );
      expect(hostView(s).targets).toEqual(["carla", "dora"]);
      expect(effectsOf(redirect(s, "carla"))).toEqual([
        { card, from: "bruno", on: "carla" },
      ]);
    },
  );

  it.each([
    ["just lost a turn to", true],
    ["is already waiting on", false],
  ])("a Block can't be deflected onto a player who %s a Block", (_, spent) => {
    const s = deflect(
      attack(
        withDeflect(
          "block",
          {},
          { effects: [effect("block", "dora", "carla", spent)] },
        ),
        "block",
      ),
    );
    expect(hostView(s).targets).toEqual(["dora"]);
    expect(redirect(s, "carla")).toBe(s);
  });

  it("a Block deflected when the only other player just lost a turn to Block falls back on the attacker", () => {
    const s = deflect(
      attack(
        withDeflect(
          "block",
          { bruno: [toHeldCard("deflect"), toHeldCard("shield")] },
          {
            players: ["ana", "bruno", "carla"],
            effects: [effect("block", "bruno", "carla", true)],
          },
        ),
        "block",
      ),
    );
    expect(s.phase).toEqual({ kind: "turn" });
    expect(effectsOf(s)).toEqual([
      { card: "block", from: "bruno", on: "carla" },
      { card: "block", from: "bruno", on: "ana" },
    ]);
  });

  it("a Toll deflected when everyone else is out falls back on the attacker", () => {
    const s = deflect(
      attack(
        withDeflect(
          "toll",
          {},
          { players: ["ana", "bruno", "carla"], out: ["carla"] },
        ),
        "toll",
      ),
    );
    expect(effectsOf(s)).toEqual([{ card: "toll", from: "bruno", on: "ana" }]);
    const hit = s.events.find((e) => e.kind === "attackHit");
    expect(hit?.kind === "attackHit" && hit.attack.chain.at(-1)).toEqual({
      by: "bruno",
      defense: "deflect",
      to: "ana",
    });
  });

  it("in a two-player game a deflected Block lands on the attacker as if the deflector had played it", () => {
    const s = deflect(
      attack(withDeflect("block", {}, { players: ["ana", "bruno"] }), "block"),
    );
    expect(effectsOf(s)).toEqual([{ card: "block", from: "bruno", on: "ana" }]);
    expect(s.phase).toEqual({ kind: "turn" });
    expect(s.turn?.player).toBe("ana");
    expect(s.pauseReasons).not.toContain("reaction");
    expect(nobodyHolds(s, "block")).toBe(true);
  });

  it("in a two-player game the attacker can Shield the deflected attack and her turn timer resumes", () => {
    const deflected = deflect(
      attack(
        withDeflect(
          "block",
          { ana: [up("block"), toHeldCard("shield")] },
          { players: ["ana", "bruno"] },
        ),
        "block",
      ),
    );
    expect(deflected.countdown?.owner).toBe("ana");
    const s = defend(deflected, "shield", 3000);
    expect(s.phase).toEqual({ kind: "turn" });
    expect(s.effects).toEqual([]);
    // 1 s used before the attack opened at 1000.
    expect(s.turnTimer?.endsAt).toBe(3000 + 59000);
  });

  it("in a two-player game a deflected Toll pays the deflector when the attacker guesses the word", () => {
    const hit = deflect(
      attack(withDeflect("toll", {}, { players: ["ana", "bruno"] }), "toll"),
    );
    expect(hit.turn?.player).toBe("ana");
    const s = act(hit, { type: "guessWord", guess: "pão de queijo" }, 3000);
    // 11 hidden letters: 22 points, half to the Toll player.
    const score = (id: PlayerId) => s.players.find((p) => p.id === id)!.score;
    expect([score("ana"), score("bruno")]).toEqual([11, 11]);
  });

  it("Deflect is refused when the attacker can't take the attack either", () => {
    const s = attack(
      withDeflect(
        "block",
        { bruno: [toHeldCard("deflect"), toHeldCard("shield")] },
        {
          players: ["ana", "bruno", "carla"],
          effects: [
            effect("block", "bruno", "carla", true),
            effect("block", "carla", "ana"),
          ],
        },
      ),
      "block",
    );
    expect(s.phase.kind).toBe("reaction");
    expect(getCard("deflect")!.canPlay(s, "bruno")).toBe(false);
    expect(hostView(s).playable).toEqual(["shield"]);
    expect(deflect(s)).toBe(s);
    const through = act(s, { type: "letAttackThrough" });
    expect(effectsOf(through)).toContainEqual({
      card: "block",
      from: "ana",
      on: "bruno",
    });
  });

  it("a new target whose Deflect has nobody else to go to sends it back to the deflector", () => {
    const picked = redirect(
      deflect(
        attack(
          withDeflect(
            "block",
            { carla: [toHeldCard("deflect")] },
            {
              players: ["ana", "bruno", "carla"],
              effects: [effect("block", "carla", "ana")],
            },
          ),
          "block",
        ),
      ),
      "carla",
    );
    expect(picked.countdown?.owner).toBe("carla");
    expect(hostView(picked).playable).toEqual(["deflect"]);
    const s = deflect(picked, 4000);
    expect(effectsOf(s)).toContainEqual({
      card: "block",
      from: "carla",
      on: "bruno",
    });
    const hit = s.events.find((e) => e.kind === "attackHit");
    expect(hit?.kind === "attackHit" && hit.attack.chain.at(-1)).toEqual({
      by: "carla",
      defense: "deflect",
      to: "bruno",
    });
  });

  it("a deflected attack can be deflected again, to anyone but the player who deflected it, the original attacker included", () => {
    const first = redirect(
      deflect(
        attack(
          withDeflect("block", { carla: [toHeldCard("deflect")] }),
          "block",
        ),
      ),
      "carla",
    );
    expect(first.countdown?.owner).toBe("carla");
    const second = deflect(first, 4000);
    expect(second.phase.kind).toBe("choosingRedirectTarget");
    expect(hostView(second).targets).toEqual(["ana", "dora"]);
    expect(redirect(second, "bruno", 5000)).toBe(second);
    const s = redirect(second, "ana", 5000);
    expect(effectsOf(s)).toEqual([{ card: "block", from: "carla", on: "ana" }]);
    expect(s.turn?.player).toBe("ana");
  });

  it("a reversed attack after a deflect goes to the player who deflected it", () => {
    const s = defend(
      redirect(
        deflect(
          attack(
            withDeflect("block", { carla: [toHeldCard("reverse")] }),
            "block",
          ),
        ),
        "carla",
      ),
      "reverse",
      4000,
    );
    expect(effectsOf(s)).toEqual([
      { card: "block", from: "carla", on: "bruno" },
    ]);
  });

  it("the deflector can Shield the attack reversed back at them", () => {
    const reversed = defend(
      redirect(
        deflect(
          attack(
            withDeflect("block", {
              bruno: [toHeldCard("deflect"), toHeldCard("shield")],
              carla: [toHeldCard("reverse")],
            }),
            "block",
          ),
        ),
        "carla",
      ),
      "reverse",
      4000,
    );
    expect(reversed.phase.kind).toBe("reaction");
    expect(reversed.countdown?.owner).toBe("bruno");
    const s = defend(reversed, "shield", 5000);
    expect(s.phase).toEqual({ kind: "turn" });
    expect(s.effects).toEqual([]);
    expect(nobodyHolds(s, "block")).toBe(true);
  });

  it("the new target's Shield cancels the deflected attack and ana's turn timer resumes with the time it had", () => {
    const s = defend(
      redirect(
        deflect(
          attack(
            withDeflect("block", { carla: [toHeldCard("shield")] }),
            "block",
          ),
        ),
        "carla",
      ),
      "shield",
      4000,
    );
    expect(s.phase).toEqual({ kind: "turn" });
    expect(s.effects).toEqual([]);
    expect(s.countdown).toBeNull();
    expect(s.pauseReasons).toEqual([]);
    // 1 s used before the attack opened at 1000.
    expect(s.turnTimer?.endsAt).toBe(4000 + 59000);
  });

  it("the new target's Capture keeps the deflected Toll with its rounds left", () => {
    const toll: HeldCard = { ...up("toll"), roundsLeft: 1 };
    const s = defend(
      redirect(
        deflect(
          attack(
            table({
              hands: {
                ana: [toll],
                bruno: [toHeldCard("deflect")],
                carla: [toHeldCard("capture"), up("double"), up("x-ray")],
              },
            }),
            "toll",
          ),
        ),
        "carla",
      ),
      "capture",
      4000,
    );
    expect(s.effects).toEqual([]);
    expect(handOf(s, "carla")).toEqual([
      up("double"),
      up("x-ray"),
      { card: "toll", faceUp: true, roundsLeft: 1 },
    ]);
  });

  it("a new target who already holds the deflected card discards it but still cancels the attack", () => {
    const s = defend(
      redirect(
        deflect(
          attack(
            withDeflect("block", {
              carla: [toHeldCard("capture"), up("block")],
            }),
            "block",
          ),
        ),
        "carla",
      ),
      "capture",
      4000,
    );
    expect(s.effects).toEqual([]);
    expect(cardsOf(s, "carla")).toEqual(["block"]);
  });

  it("the deflector can't change their mind while the host picks the new target", () => {
    const s = deflect(
      attack(
        withDeflect("block", {
          bruno: [toHeldCard("deflect"), toHeldCard("shield")],
        }),
        "block",
      ),
    );
    expect(defend(s, "shield", 2500)).toBe(s);
    expect(act(s, { type: "letAttackThrough" }, 2500)).toBe(s);
  });

  it("an out player can deflect", () => {
    const s = deflect(
      attack(withDeflect("block", {}, { out: ["bruno"] }), "block"),
    );
    expect(s.phase.kind).toBe("choosingRedirectTarget");
  });

  it("the deflector leaving while the new target is picked ends the attack and gives the card back to ana", () => {
    const s = act(
      deflect(attack(withDeflect("block"), "block")),
      { type: "playerLeaves", player: "bruno" },
      2500,
    );
    expect(s.phase).toEqual({ kind: "turn" });
    expect(cardsOf(s, "ana")).toEqual(["block"]);
    expect(s.effects).toEqual([]);
    expect(s.pauseReasons).toEqual([]);
    expect(s.turn?.player).toBe("ana");
  });

  it("the new target leaving mid-countdown ends the attack and gives the card back to ana", () => {
    const s = act(
      redirect(
        deflect(
          attack(
            withDeflect("block", { carla: [toHeldCard("shield")] }),
            "block",
          ),
        ),
        "carla",
      ),
      { type: "playerLeaves", player: "carla" },
      4000,
    );
    expect(s.phase).toEqual({ kind: "turn" });
    expect(s.countdown).toBeNull();
    expect(cardsOf(s, "ana")).toEqual(["block"]);
    expect(s.effects).toEqual([]);
    expect(s.turn?.player).toBe("ana");
  });

  it("the deflector leaving during the new target's countdown discards the card", () => {
    const s = act(
      redirect(
        deflect(
          attack(
            withDeflect("block", { carla: [toHeldCard("shield")] }),
            "block",
          ),
        ),
        "carla",
      ),
      { type: "playerLeaves", player: "bruno" },
      4000,
    );
    expect(s.phase).toEqual({ kind: "turn" });
    expect(nobodyHolds(s, "block")).toBe(true);
    expect(handOf(s, "carla")).toEqual([up("shield")]);
  });

  it("the host's pause refuses the pick, and resuming it leaves ana's turn timer stopped until the pick", () => {
    const choosing = deflect(attack(withDeflect("block"), "block"));
    const paused = act(
      choosing,
      { type: "setPause", reason: "manual", paused: true },
      2500,
    );
    expect(redirect(paused, "carla")).toBe(paused);
    const resumed = act(
      paused,
      { type: "setPause", reason: "manual", paused: false },
      3500,
    );
    expect(resumed.phase.kind).toBe("choosingRedirectTarget");
    expect(resumed.turnTimer?.endsAt).toBeNull();
    expect(resumed.turnTimer?.remainingMs).toBe(59000);
    const s = redirect(resumed, "carla", 4000);
    expect(effectsOf(s)).toEqual([
      { card: "block", from: "bruno", on: "carla" },
    ]);
    expect(s.turnTimer?.endsAt).toBe(4000 + 59000);
  });

  it("open card details refuse the pick, and the attack card shown is ana's", () => {
    const choosing = deflect(attack(withDeflect("block"), "block"));
    const open = act(
      choosing,
      { type: "openCardDetails", details: { kind: "attack" } },
      2500,
    );
    expect(open.cardDetails).toEqual({ kind: "attack" });
    expect(redirect(open, "carla")).toBe(open);
    const closed = act(open, { type: "closeCardDetails" }, 2800);
    expect(redirect(closed, "carla").phase).toEqual({ kind: "turn" });
  });

  it("a waiting full-hand choice refuses the pick", () => {
    const choosing = deflect(attack(withDeflect("block"), "block"));
    const waiting: GameState = {
      ...choosing,
      pendingCards: [{ id: 500, player: "dora", card: "double" }],
    } as GameState;
    expect(redirect(waiting, "carla")).toBe(waiting);
  });

  it("Deflect can still be played after the countdown's zero", () => {
    const s = attack(withDeflect("block"), "block");
    const tick = act(
      s,
      { type: "timerExpired", timerId: s.countdown!.id },
      7000,
    );
    expect(tick.phase.kind).toBe("reaction");
    expect(deflect(tick, 8000).phase.kind).toBe("choosingRedirectTarget");
  });

  it("the first countdown's late tick does nothing while the host picks", () => {
    const opened = attack(withDeflect("block"), "block");
    const choosing = deflect(opened);
    expect(choosing.countdown).toBeNull();
    const late = act(
      choosing,
      { type: "timerExpired", timerId: opened.countdown!.id },
      9000,
    );
    expect(late).toBe(choosing);
  });

  it("the new target's countdown starts when the host picks, not when Deflect was played", () => {
    const s = redirect(
      deflect(
        attack(
          withDeflect("block", { carla: [toHeldCard("shield")] }),
          "block",
        ),
      ),
      "carla",
      4000,
    );
    expect(s.countdown).toMatchObject({ owner: "carla", endsAt: 9000 });
    expect(handOf(s, "carla")).toEqual([up("shield")]);
    expect(handOf(s, "dora")).toEqual([]);
  });

  it("the same deflect sequence replays to the same game", () => {
    const play = () =>
      defend(
        redirect(
          deflect(
            attack(
              withDeflect("toll", {
                carla: [toHeldCard("reverse")],
                bruno: [toHeldCard("deflect"), toHeldCard("shield")],
              }),
              "toll",
            ),
          ),
          "carla",
        ),
        "reverse",
        4000,
      );
    expect(play()).toEqual(play());
  });
});
