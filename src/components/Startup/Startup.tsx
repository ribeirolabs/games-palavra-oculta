import { useLayoutEffect, useRef } from "react";

import { t } from "../../i18n";
import { questionMark } from "../CardArt/art";
import { frameSize, startup } from "./variants";

export interface StartupProps {
  mode: "notebook" | "tv";
  /** Notebook only: the Jogar button. */
  onPlay?: () => void;
}

/** The title screen. Draws the design's frame and scales it to fit its parent. */
export function Startup({ mode, onPlay }: StartupProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const s = startup({ mode });

  // ponytail: same fit as ui-stage's, kept local because both tasks run in parallel.
  useLayoutEffect(() => {
    const root = rootRef.current;
    const frame = frameRef.current;
    if (!root || !frame) return;
    const { width, height } = frameSize[mode];
    const observer = new ResizeObserver(() => {
      frame.style.zoom = String(
        Math.min(root.clientWidth / width, root.clientHeight / height),
      );
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, [mode]);

  return (
    <div ref={rootRef} className={s.root()}>
      <div ref={frameRef} data-part="frame" className={s.frame()}>
        <div data-part="floor" className={s.floor()} />
        <div data-part="back-left" className={s.backLeft()}>
          <div className={s.backZoom()}>
            <CardBack />
          </div>
        </div>
        <div data-part="back-right" className={s.backRight()}>
          <div className={s.backZoom()}>
            <CardBack />
          </div>
        </div>
        <div data-part="hero" className={s.hero({ class: "transform-3d" })}>
          <div className={s.heroZoom({ class: "transform-3d" })}>
            {/* The back only shows while the intro turns the card over */}
            <div className="relative transform-3d">
              <div className="backface-hidden">
                <HeroCard />
              </div>
              <div
                data-part="hero-back"
                className="absolute -top-1 -left-1 rotate-y-180 backface-hidden"
              >
                <CardBack width={528} height={748} />
              </div>
            </div>
          </div>
        </div>
        <div data-part="action" className={s.action()}>
          {mode === "notebook" ? (
            <button
              type="button"
              onClick={onPlay}
              className="flex h-[100px] cursor-pointer items-center gap-5 rounded-[18px] border border-ink bg-linear-to-b from-gold-260 to-gold-510 px-16 font-ui text-[46px] font-bold text-wood-900 shadow-button-gold"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="size-[38px] flex-none fill-current"
              >
                <path
                  fillRule="evenodd"
                  d="M6 4.500a1.500 1.500 0 0 1 2.300-1.250l11 7.200a1.800 1.800 0 0 1 0 3.100l-11 7.200A1.500 1.500 0 0 1 6 19.500z"
                />
              </svg>
              {t("ui-startup.play")}
            </button>
          ) : (
            <p className="font-ui text-[48px] leading-[100px] font-bold whitespace-nowrap text-brass-305">
              {t("ui-startup.soon")}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function CardBack({ width = 372, height = 530 }) {
  return (
    <svg
      aria-hidden="true"
      width={width}
      height={height}
      viewBox="0 0 372 530"
      preserveAspectRatio="none"
      className="block"
    >
      <rect x={2} y={2} width={368} height={526} rx={36} className="fill-ink" />
      <rect
        x={5}
        y={5}
        width={362}
        height={520}
        rx={33}
        className="fill-brass-565"
      />
      <rect
        x={17}
        y={17}
        width={338}
        height={496}
        rx={22}
        className="fill-iron-780"
      />
      <g transform="translate(86 110) scale(2)">
        <rect width={100} height={155} rx={50} className="fill-iron-870" />
        <g className="fill-iron-780">{questionMark}</g>
      </g>
    </svg>
  );
}

function Letters({
  word,
  className,
  letterClassName,
  part,
}: {
  word: string;
  className: string;
  letterClassName?: string;
  part?: string;
}) {
  return (
    <div
      className={`flex w-[372px] justify-between font-title leading-[78px] font-bold ${className}`}
    >
      {[...word.toUpperCase()].map((letter, i) => (
        <span key={i} data-part={part} className={letterClassName}>
          {letter}
        </span>
      ))}
    </div>
  );
}

function HeroCard() {
  return (
    <div
      role="img"
      aria-label={t("ui-startup.name")}
      className="h-[740px] w-[520px] rounded-[44px] bg-linear-165 from-gold-145 via-gold-260 via-35% to-gold-510 p-4 shadow-hero outline-4 outline-ink"
    >
      <div className="relative flex h-full flex-col items-center rounded-[28px] bg-linear-to-b from-iron-730 to-iron-910 to-88%">
        <svg
          aria-hidden="true"
          width={488}
          height={708}
          viewBox="0 0 488 708"
          className="absolute top-0 left-0"
        >
          <path
            d="M46 12H442A34 34 0 0 0 476 46V662A34 34 0 0 0 442 696H46A34 34 0 0 0 12 662V46A34 34 0 0 0 46 12z"
            fill="none"
            strokeWidth={3}
            className="stroke-brass-300"
          />
          <path
            d="M25 15l10 10-10 10-10-10zM463 15l10 10-10 10-10-10zM25 673l10 10-10 10-10-10zM463 673l10 10-10 10-10-10z"
            className="fill-brass-300"
          />
        </svg>
        <svg
          aria-hidden="true"
          width={246}
          height={381}
          viewBox="-4 -4 108 163"
          className="relative mt-[46px] block"
        >
          <rect
            x={-1.5}
            y={-1.5}
            width={103}
            height={158}
            rx={51.5}
            strokeWidth={3}
            className="fill-iron-910 stroke-gold-260"
          />
          <g className="fill-gold-260">{questionMark}</g>
        </svg>
        <div className="relative mt-[30px] flex flex-col items-center gap-2.5">
          <Letters
            word={t("ui-startup.top")}
            className="text-[70px] text-cream-65"
          />
          <div className="h-[3px] w-[372px] bg-brass-470" />
          <Letters
            word={t("ui-startup.bottom")}
            className="text-[82px]"
            // Each letter carries the gradient, so the intro can move it
            letterClassName="bg-linear-to-b from-gold-145 via-gold-260 via-45% to-gold-510 bg-clip-text text-transparent"
            part="name-letter"
          />
        </div>
      </div>
    </div>
  );
}
