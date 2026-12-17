import { useLayoutEffect, useRef, type ReactNode } from "react";

import { stage } from "./variants";

export interface StageProps {
  players: ReactNode;
  word: ReactNode;
  info: ReactNode;
  footer: ReactNode;
  /** Full mode: the host's line under the stage. Absent on the TV. */
  controls?: ReactNode;
  /** Covers the whole 1920×1080 stage, above every slot: card details, countdowns. */
  overlay?: ReactNode;
}

const WIDTH = 1920;
const HEIGHT = 1080;

/** `cond && <X />` and `cond ? <X /> : null` must not leave an empty layer that blocks clicks. */
const shown = (node: ReactNode) => node != null && node !== false;

/** The 1920×1080 design canvas, zoomed to fit the space it gets. */
export function Stage({
  players,
  word,
  info,
  footer,
  controls,
  overlay,
}: StageProps) {
  const areaRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const s = stage();

  useLayoutEffect(() => {
    const area = areaRef.current;
    const canvas = canvasRef.current;
    if (!area || !canvas) return;
    const fit = () => {
      canvas.style.zoom = String(
        Math.min(area.clientWidth / WIDTH, area.clientHeight / HEIGHT),
      );
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(area);
    return () => observer.disconnect();
  }, []);

  return (
    <div className={s.root()}>
      <div ref={areaRef} className={s.area()}>
        <div ref={canvasRef} className={s.canvas()}>
          <div className={s.players()}>{players}</div>
          <div className={s.word()}>{word}</div>
          <div className={s.info()}>{info}</div>
          <div className={s.footer()}>{footer}</div>
          {shown(overlay) && <div className={s.overlay()}>{overlay}</div>}
        </div>
      </div>
      {shown(controls) && <div className={s.controls()}>{controls}</div>}
    </div>
  );
}
