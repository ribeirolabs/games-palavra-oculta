import { describe, expectTypeOf, it } from "vitest";
import type {
  Action,
  ActionHandlers,
  ActionMeta,
  CardChoice,
  CardDefinition,
  GameState,
  HostView,
  Letter,
  PublicCard,
  PublicPlayer,
  PublicTimer,
  PublicView,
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
});
