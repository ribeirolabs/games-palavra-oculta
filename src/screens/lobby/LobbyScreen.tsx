import { useLayoutEffect, useRef } from "react";

import { LobbyMoreOptions } from "../../components/LobbyMoreOptions/LobbyMoreOptions";
import { LobbyPlayers } from "../../components/LobbyPlayers/LobbyPlayers";
import { LobbySettings } from "../../components/LobbySettings/LobbySettings";
import { nameIsFree, nameKey } from "../../engine/names";
import type { GameState, Settings } from "../../engine/types";
import type { Dispatch } from "../../storage/useGame";
import { openTvWindow, useTvConnected } from "../../tv/presence";

export interface LobbyScreenProps {
  state: GameState;
  dispatch: Dispatch;
}

// The lobby board in lobby.html.
const WIDTH = 1440;
const HEIGHT = 900;

export function LobbyScreen({ state, dispatch }: LobbyScreenProps) {
  const { players, settings } = state;
  const tvConnected = useTvConnected();
  const areaRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);

  // ponytail: third copy of Stage's and Startup's fit; a shared hook is a later cleanup.
  useLayoutEffect(() => {
    const area = areaRef.current;
    const frame = frameRef.current;
    if (!area || !frame) return;
    const fit = () => {
      frame.style.zoom = String(
        Math.min(area.clientWidth / WIDTH, area.clientHeight / HEIGHT),
      );
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(area);
    return () => observer.disconnect();
  }, []);

  const invalid = players
    .filter((p) => !nameIsFree(players, p.name, p.id))
    .map((p) => ({
      player: p.id,
      reason: nameKey(p.name) === "" ? ("blank" as const) : ("taken" as const),
    }));

  const changeSettings = (changes: Partial<Settings>) =>
    dispatch({ type: "updateSettings", settings: changes });

  return (
    <main
      ref={areaRef}
      className="flex h-dvh w-full items-center justify-center overflow-hidden texture-stone"
    >
      <div
        ref={frameRef}
        className="relative h-[900px] w-[1440px] shrink-0 text-cream-145"
      >
        <div className="absolute top-10 left-[60px] h-[700px] w-[500px]">
          <LobbyPlayers
            players={players}
            invalid={invalid}
            onAdd={() => {}}
            onRemove={(player) => dispatch({ type: "removePlayer", player })}
            onMove={(player, toIndex) =>
              dispatch({ type: "movePlayer", player, toIndex })
            }
            onRename={(player, name) =>
              dispatch({ type: "renamePlayer", player, name })
            }
          />
        </div>
        {/* The panel fills its 700px and grows past it when More options is open. */}
        <div className="absolute top-10 right-[60px] left-[584px] h-[700px] overflow-y-auto *:min-h-full">
          <LobbySettings
            settings={settings}
            tvConnected={tvConnected}
            onChange={changeSettings}
            onOpenTv={openTvWindow}
          >
            <LobbyMoreOptions settings={settings} onChange={changeSettings} />
          </LobbySettings>
        </div>
      </div>
    </main>
  );
}
