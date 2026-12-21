import { describe, expectTypeOf, it } from "vitest";
import type {
  Action,
  ActionHandlers,
  ActionMeta,
  Attack,
  CardChoice,
  CardDefinition,
  CardDetails,
  CardPlay,
  GameState,
  HeldBack,
  HostView,
  Letter,
  PauseReason,
  Phase,
  PublicCard,
  PublicCardDetails,
  PublicPlayer,
  PublicTimer,
  PlayerId,
  PublicView,
  RoundEnd,
  ShopOption,
} from "./types";

describe("types", () => {
  it("gives the callLetter handler a letter with now and seed", () => {
    type Handler = NonNullable<ActionHandlers["callLetter"]>;
    expectTypeOf<Parameters<Handler>[1]>().toEqualTypeOf<
      { type: "callLetter"; letter: Letter } & { now: number; seed: number }
    >();
  });

  it("gives undo no payload besides now and seed", () => {
    type Undo = Extract<Action, { type: "undo" }>;
    expectTypeOf<Exclude<keyof Undo, "type">>().toEqualTypeOf<"now" | "seed">();
  });

  it("keeps the word out of the public view and in the host view", () => {
    expectTypeOf<
      "word" extends keyof PublicView ? true : false
    >().toEqualTypeOf<false>();
    expectTypeOf<HostView["word"]>().toEqualTypeOf<string>();
  });

  it("lists in the host view who can Cut In", () => {
    expectTypeOf<HostView["cutIn"]>().toEqualTypeOf<PlayerId[]>();
  });

  it("gives a face-down card no card id", () => {
    type FaceDown = Extract<PublicCard, { faceDown: true }>;
    expectTypeOf<
      "card" extends keyof FaceDown ? true : false
    >().toEqualTypeOf<false>();
  });

  it("keeps a timer's follow-up action out of the public view", () => {
    expectTypeOf<
      "onExpire" extends keyof PublicTimer ? true : false
    >().toEqualTypeOf<false>();
  });

  it("gives each public player a streak that is null with the shop on", () => {
    expectTypeOf<PublicPlayer["streak"]>().toEqualTypeOf<number | null>();
  });

  it("discards by hand index", () => {
    expectTypeOf<
      Extract<Action, { type: "resolveIncomingCard" }>["discard"]
    >().toEqualTypeOf<number | "new">();
    expectTypeOf<
      Extract<Action, { type: "shopBuy" }>["discard"]
    >().toEqualTypeOf<number | undefined>();
  });

  it("gives a card's play the action's time and seed", () => {
    type Play = Parameters<CardDefinition["play"]>;
    expectTypeOf<Play[2]>().toEqualTypeOf<ActionMeta>();
    expectTypeOf<Play[3]>().toEqualTypeOf<CardChoice | undefined>();
  });

  it("remembers the words the game has used", () => {
    expectTypeOf<GameState["usedWords"]>().toEqualTypeOf<string[]>();
  });

  it("gives both views the word value", () => {
    expectTypeOf<PublicView["wordValue"]>().toEqualTypeOf<number>();
    expectTypeOf<HostView["wordValue"]>().toEqualTypeOf<number>();
  });

  it("gives the full-hand choice its own pause reason", () => {
    expectTypeOf<"incomingCard">().toExtend<PauseReason>();
  });

  it("points card details at a hand, a waiting card, the attack card or a waiting Double", () => {
    expectTypeOf<CardDetails["kind"]>().toEqualTypeOf<
      "hand" | "pending" | "attack" | "waiting" | undefined
    >();
    expectTypeOf<
      Extract<CardDetails, { kind: "pending" }>["id"]
    >().toEqualTypeOf<number>();
  });

  it("holds back a prize draw, the last-place cards or the rest of the next round", () => {
    expectTypeOf<HeldBack["kind"]>().toEqualTypeOf<
      "prizeDraw" | "shopOrRoundStart" | "lastPlaceCards"
    >();
    expectTypeOf<GameState["heldBack"]>().toEqualTypeOf<
      HeldBack[] | undefined
    >();
  });

  it("names what to open when opening details", () => {
    expectTypeOf<
      Extract<Action, { type: "openCardDetails" }>["details"]
    >().toEqualTypeOf<CardDetails>();
  });

  it("never names a face-down card in the view's details", () => {
    expectTypeOf<PublicCardDetails["card"]>().toEqualTypeOf<PublicCard>();
  });

  it("gives a played card its count", () => {
    expectTypeOf<CardPlay["roundsLeft"]>().toEqualTypeOf<
      number | null | undefined
    >();
    expectTypeOf<Attack["roundsLeft"]>().toEqualTypeOf<
      number | null | undefined
    >();
  });

  it("can name the letter in the pause after a miss", () => {
    expectTypeOf<
      Extract<Phase, { kind: "afterMiss" }>["missed"]
    >().toEqualTypeOf<Letter | undefined>();
  });

  it("can name who completed the word", () => {
    expectTypeOf<
      Extract<RoundEnd, { kind: "completed" }>["by"]
    >().toEqualTypeOf<PlayerId | undefined>();
  });

  it("lets the shop go back to the option step", () => {
    expectTypeOf<
      Extract<Action, { type: "shopChoose" }>["option"]
    >().toEqualTypeOf<ShopOption | null>();
  });

  it("lets a card mark a player cursed, blocked, tolled or pressured", () => {
    expectTypeOf<
      ReturnType<NonNullable<CardDefinition["mark"]>>
    >().toEqualTypeOf<"cursed" | "blocked" | "tolled" | "pressured" | null>();
    expectTypeOf<PublicPlayer["cursed"]>().toEqualTypeOf<boolean>();
    expectTypeOf<PublicPlayer["blocked"]>().toEqualTypeOf<boolean>();
    expectTypeOf<PublicPlayer["tolled"]>().toEqualTypeOf<boolean>();
    expectTypeOf<PublicPlayer["pressured"]>().toEqualTypeOf<boolean>();
  });
});
