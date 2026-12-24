import { describe, expect, it } from "vitest";
import { cardWait, makePlayer, makeState, revealWait } from "../../fixtures";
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
    expect(hostView(s).targets).toEqual(["ana", "dora"]);
    expect(redirect(s, "carla")).toBe(s);
  });

  it.each(["block", "curse"] as const)(
    "a deflected %s can go to a player who is out",
    (card) => {
      const s = deflect(
        attack(withDeflect(card, {}, { out: ["carla"] }), card),
      );
      expect(hostView(s).targets).toEqual(["ana", "carla", "dora"]);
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
    expect(hostView(s).targets).toEqual(["ana", "dora"]);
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
    expect(s.turnTimer?.endsAt).toBe(3000 + 59000 + cardWait("shield"));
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

  it("a deflected attack can be deflected again, to anyone else, the original attacker included", () => {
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
    expect(hostView(second).targets).toEqual(["ana", "bruno", "dora"]);
    expect(redirect(second, "carla", 5000)).toBe(second);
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
    expect(s.turnTimer?.endsAt).toBe(4000 + 59000 + cardWait("shield"));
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
    expect(s.turnTimer?.endsAt).toBe(4000 + 59000 + cardWait("hit"));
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
    expect(s.countdown).toMatchObject({
      owner: "carla",
      endsAt: 9000 + revealWait(),
    });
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

describe("deflect fall-back on the attacker, colliding with other rules", () => {
  const two = { players: ["ana", "bruno"] as PlayerId[] };
  const hitChain = (state: GameState) => {
    const hit = state.events.findLast((e) => e.kind === "attackHit");
    return hit?.kind === "attackHit" ? hit.attack.chain : null;
  };

  it("in a two-player game a deflected Pressure gives the attacker 5 seconds at once, not on her next turn", () => {
    const s = deflect(attack(withDeflect("pressure", {}, two), "pressure"));
    expect(effectsOf(s)).toEqual([
      { card: "pressure", from: "bruno", on: "ana" },
    ]);
    // The scenes of the Deflect and its hit play first.
    expect(s.turnTimer).toMatchObject({
      owner: "ana",
      durationMs: 5000,
      endsAt: 2000 + cardWait("deflected", "hit") + 5000,
    });
    const bruno = pass(s);
    expect(bruno.turnTimer).toMatchObject({
      owner: "bruno",
      durationMs: 60000,
    });
    const ana = pass(bruno);
    expect(ana.turnTimer).toMatchObject({ owner: "ana", durationMs: 60000 });
  });

  it("in a two-player game the attacker's own Deflect sends it back to the first deflector, who can Shield it", () => {
    const back = deflect(
      attack(
        withDeflect(
          "block",
          {
            ana: [up("block"), toHeldCard("deflect")],
            bruno: [toHeldCard("deflect"), toHeldCard("shield")],
          },
          two,
        ),
        "block",
      ),
    );
    expect(back.countdown?.owner).toBe("ana");
    expect(hostView(back).playable).toEqual(["deflect"]);
    const again = deflect(back, 3000);
    expect(again.phase).toEqual({
      kind: "reaction",
      attack: {
        card: "block",
        from: "ana",
        target: "bruno",
        chain: [
          { by: "bruno", defense: "deflect", to: "ana" },
          { by: "ana", defense: "deflect", to: "bruno" },
        ],
        caster: "ana",
        roundsLeft: null,
      },
    });
    expect(again.countdown?.owner).toBe("bruno");
    const s = defend(again, "shield", 4000);
    expect(s.phase).toEqual({ kind: "turn" });
    expect(s.effects).toEqual([]);
    expect(s.turnTimer?.endsAt).toBe(4000 + 59000 + cardWait("shield"));
  });

  it("in a two-player game the attacker's Reverse lands the deflected-back Block on the deflector", () => {
    const s = defend(
      deflect(
        attack(
          withDeflect(
            "block",
            { ana: [up("block"), toHeldCard("reverse")] },
            two,
          ),
          "block",
        ),
      ),
      "reverse",
      3000,
    );
    expect(effectsOf(s)).toEqual([{ card: "block", from: "ana", on: "bruno" }]);
    expect(hitChain(s)).toEqual([
      { by: "bruno", defense: "deflect", to: "ana" },
      { by: "ana", defense: "reverse", to: "bruno" },
    ]);
  });

  it("in a two-player game the attacker captures her own deflected Block and can play it again the same turn", () => {
    const captured = defend(
      deflect(
        attack(
          withDeflect(
            "block",
            { ana: [up("block"), toHeldCard("capture")] },
            two,
          ),
          "block",
        ),
      ),
      "capture",
      3000,
    );
    expect(captured.effects).toEqual([]);
    expect(handOf(captured, "ana")).toEqual([up("block")]);
    expect(captured.turn?.player).toBe("ana");
    const s = attack(captured, "block");
    expect(effectsOf(s)).toEqual([{ card: "block", from: "ana", on: "bruno" }]);
  });

  it("in a two-player game the attacker captures her own deflected rare Toll with its rounds left", () => {
    const s = defend(
      deflect(
        attack(
          withDeflect(
            "toll",
            { ana: [{ ...up("toll"), roundsLeft: 1 }, toHeldCard("capture")] },
            two,
          ),
          "toll",
        ),
      ),
      "capture",
      3000,
    );
    expect(s.effects).toEqual([]);
    expect(handOf(s, "ana")).toEqual([
      { card: "toll", faceUp: true, roundsLeft: 1 },
    ]);
  });

  it("in a two-player game a Deflect played after the countdown's zero falls back, and the attacker's countdown at zero waits for the host", () => {
    const opened = attack(
      withDeflect("block", { ana: [up("block"), toHeldCard("shield")] }, two),
      "block",
    );
    const zero = act(
      opened,
      { type: "timerExpired", timerId: opened.countdown!.id },
      7000,
    );
    const back = deflect(zero, 8000);
    expect(back.countdown).toMatchObject({
      owner: "ana",
      endsAt: 13000 + revealWait(1, "deflected"),
    });
    const late = act(
      back,
      { type: "timerExpired", timerId: back.countdown!.id },
      back.countdown!.endsAt!,
    );
    expect(late.phase.kind).toBe("reaction");
    const s = act(late, { type: "letAttackThrough" }, 20000);
    expect(effectsOf(s)).toEqual([{ card: "block", from: "bruno", on: "ana" }]);
    expect(s.pauseReasons).toEqual([]);
    expect(s.turnTimer?.endsAt).toBe(20000 + 59000 + cardWait("letThrough"));
  });

  it("in a two-player game a deflected Card Steal lets the deflector take a face-up card from the attacker", () => {
    const s = deflect(
      attack(
        withDeflect(
          "card-steal",
          { ana: [up("card-steal"), up("x-ray"), up("curse")] },
          two,
        ),
        "card-steal",
      ),
    );
    expect(s.phase).toEqual({
      kind: "choosingSteal",
      play: { player: "bruno", card: "card-steal" },
    });
    const taken = act(
      s,
      { type: "chooseSteal", from: "ana", card: "x-ray" },
      3000,
    );
    expect(cardsOf(taken, "bruno")).toEqual(["x-ray"]);
    expect(cardsOf(taken, "ana")).toEqual(["curse"]);
    expect(taken.phase).toEqual({ kind: "turn" });
  });

  it("in a two-player game a Card Steal can't be deflected back at an attacker with nothing to take, and the host lets it through", () => {
    const s = attack(
      withDeflect(
        "card-steal",
        { bruno: [toHeldCard("deflect"), up("x-ray")] },
        two,
      ),
      "card-steal",
    );
    expect(hostView(s).playable).toEqual([]);
    expect(deflect(s)).toBe(s);
    const through = act(s, { type: "letAttackThrough" });
    expect(through.phase).toEqual({
      kind: "choosingSteal",
      play: { player: "ana", card: "card-steal" },
    });
  });

  it("in a two-player game the attacker's deflected-back Block costs her next turn, not this one", () => {
    const s = deflect(attack(withDeflect("block", {}, two), "block"));
    expect(s.turn?.player).toBe("ana");
    const bruno = pass(s);
    expect(bruno.turn?.player).toBe("bruno");
    // Ana's turn is lost, so bruno plays again.
    const skipped = pass(bruno);
    expect(skipped.turn?.player).toBe("bruno");
    expect(pass(skipped).turn?.player).toBe("ana");
  });

  it("in a two-player game a deflected Curse makes the attacker's next correct letter score nothing", () => {
    const s = act(
      deflect(attack(withDeflect("curse", {}, two), "curse")),
      { type: "callLetter", letter: "E" },
      3000,
    );
    const ana = s.players.find((p) => p.id === "ana")!;
    expect(ana.score).toBe(0);
    expect(ana.streak).toBe(1);
    expect(s.effects).toEqual([]);
  });

  it("a deflected Block still opens the pick when the only other player is out, because Block can target out players", () => {
    const s = deflect(
      attack(
        withDeflect(
          "block",
          {},
          { players: ["ana", "bruno", "carla"], out: ["carla"] },
        ),
        "block",
      ),
    );
    expect(s.phase.kind).toBe("choosingRedirectTarget");
    expect(hostView(s).targets).toEqual(["ana", "carla"]);
  });

  it("in a two-player game an out deflector sends a Block back to the attacker", () => {
    const s = deflect(
      attack(withDeflect("block", {}, { ...two, out: ["bruno"] }), "block"),
    );
    expect(effectsOf(s)).toEqual([{ card: "block", from: "bruno", on: "ana" }]);
    expect(s.turn?.player).toBe("ana");
  });

  it("the same two-player fall-back chain replays to the same game", () => {
    const play = () =>
      defend(
        deflect(
          deflect(
            attack(
              withDeflect(
                "toll",
                {
                  ana: [up("toll"), toHeldCard("deflect")],
                  bruno: [toHeldCard("deflect"), toHeldCard("shield")],
                },
                two,
              ),
              "toll",
            ),
          ),
          3000,
        ),
        "shield",
        4000,
      );
    expect(play()).toEqual(play());
  });

  it("in a two-player game a Card Steal can be deflected back to take the attacker's revealed Deflect, since the deflector's own Deflect has left his hand", () => {
    const s = attack(
      withDeflect(
        "card-steal",
        { ana: [up("card-steal"), up("deflect")] },
        two,
      ),
      "card-steal",
    );
    expect(hostView(s).playable).toEqual(["deflect"]);
    // Ana's revealed Deflect is a defense she holds, so she gets a countdown.
    const countdown = deflect(s);
    expect(countdown.countdown?.owner).toBe("ana");
    const taken = act(countdown, { type: "letAttackThrough" }, 2500);
    expect(taken.phase).toEqual({ kind: "turn" });
    expect(cardsOf(taken, "ana")).toEqual([]);
    expect(cardsOf(taken, "bruno")).toEqual(["deflect"]);
  });

  it("in a two-player game a deflected-back Block and a second Block on bruno make each lose one turn, and the turn still finds a player", () => {
    const back = deflect(attack(withDeflect("block", {}, two), "block"));
    // Ana earns another Block later in the same turn.
    const earned: GameState = {
      ...back,
      players: back.players.map((p) =>
        p.id === "ana" ? { ...p, hand: [up("block")] } : p,
      ),
    };
    const both = attack(earned, "block");
    expect(effectsOf(both)).toEqual([
      { card: "block", from: "bruno", on: "ana" },
      { card: "block", from: "ana", on: "bruno" },
    ]);
    const next = pass(both);
    expect(next.turn?.player).toBe("bruno");
    expect(effectsOf(next)).toEqual([
      { card: "block", from: "bruno", on: "ana" },
    ]);
    expect(pass(next).turn?.player).toBe("ana");
  });

  it("in a two-player game a deflected-back Block survives the round the attacker wins and costs her first turn of the next one", () => {
    const back = deflect(attack(withDeflect("block", {}, two), "block"));
    const won = act(back, { type: "guessWord", guess: "pão de queijo" }, 3000);
    expect(won.phase.kind).toBe("roundEnd");
    expect(effectsOf(won)).toEqual([
      { card: "block", from: "bruno", on: "ana" },
    ]);
    const next = act(
      act(won, { type: "nextRound" }, 4000),
      { type: "closeLastPlaceCards" },
      4000,
    );
    expect(next.turn?.player).toBe("bruno");
    expect(pass(next).turn?.player).toBe("bruno");
  });
});

describe("deflect picked back at the attacker, with other players to choose from", () => {
  it.each(["block", "curse", "toll"] as const)(
    "a %s picked back lands on the attacker as if the deflector had played it, and her turn goes on with the time it had",
    (card) => {
      const s = redirect(deflect(attack(withDeflect(card), card)), "ana");
      expect(effectsOf(s)).toEqual([{ card, from: "bruno", on: "ana" }]);
      expect(s.phase).toEqual({ kind: "turn" });
      expect(s.turn?.player).toBe("ana");
      expect(s.pauseReasons).toEqual([]);
      // 1 s used before the attack opened at 1000.
      expect(s.turnTimer?.endsAt).toBe(3000 + 59000 + cardWait("hit"));
      expect(nobodyHolds(s, card)).toBe(true);
    },
  );

  it("a Block can't be picked back onto an attacker already waiting on a Block", () => {
    const s = deflect(
      attack(
        withDeflect("block", {}, { effects: [effect("block", "dora", "ana")] }),
        "block",
      ),
    );
    expect(hostView(s).targets).toEqual(["carla", "dora"]);
    expect(redirect(s, "ana")).toBe(s);
  });

  it("a Card Steal can be picked back only at an attacker with something to take, and the deflector does the taking", () => {
    const hands = { carla: [up("double")] };
    const empty = deflect(
      attack(withDeflect("card-steal", hands), "card-steal"),
    );
    expect(hostView(empty).targets).toEqual(["carla"]);
    expect(redirect(empty, "ana")).toBe(empty);

    const taken = redirect(
      deflect(
        attack(
          withDeflect("card-steal", {
            ...hands,
            ana: [up("card-steal"), up("x-ray")],
          }),
          "card-steal",
        ),
      ),
      "ana",
    );
    expect(cardsOf(taken, "bruno")).toEqual(["x-ray"]);
    expect(cardsOf(taken, "ana")).toEqual([]);
    expect(taken.phase).toEqual({ kind: "turn" });
  });

  it("an attack picked back and forth between the attacker and the deflector ends when their Deflects run out", () => {
    let s = attack(
      withDeflect("block", {
        ana: [up("block"), toHeldCard("deflect"), toHeldCard("deflect")],
        bruno: [toHeldCard("deflect"), toHeldCard("deflect")],
      }),
      "block",
    );
    let now = 2000;
    for (const to of ["ana", "bruno", "ana"]) {
      s = redirect(deflect(s, now), to, now + 500);
      // Only Ana's first time has defenses to turn up: they stay open.
      const wait = now === 2000 ? revealWait(2) : 0;
      expect(s.countdown).toMatchObject({
        owner: to,
        endsAt: now + 5500 + wait,
      });
      now += 1000;
    }
    s = redirect(deflect(s, now), "bruno", now + 500);
    expect(effectsOf(s)).toEqual([{ card: "block", from: "ana", on: "bruno" }]);
    expect(s.players.flatMap((p) => p.hand)).toEqual([]);
    expect(s.turnTimer?.endsAt).toBe(now + 500 + 59000 + cardWait("hit"));
  });

  it.each([
    ["while the new target is picked", false],
    ["during her own countdown, once it was picked back", true],
  ])(
    "the attacker leaving %s discards the attack and passes the turn",
    (_, picked) => {
      const choosing = deflect(
        attack(
          withDeflect("block", { ana: [up("block"), toHeldCard("shield")] }),
          "block",
        ),
      );
      const s = act(
        picked ? redirect(choosing, "ana") : choosing,
        { type: "playerLeaves", player: "ana" },
        4000,
      );
      expect(s.phase).toEqual({ kind: "turn" });
      expect(s.effects).toEqual([]);
      expect(nobodyHolds(s, "block")).toBe(true);
      expect(s.countdown).toBeNull();
      expect(s.turn?.player).toBe("bruno");
      expect(s.turnTimer).toMatchObject({ owner: "bruno", endsAt: 64000 });
    },
  );
});
