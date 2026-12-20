import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { tv } from "tailwind-variants";

import { AdminHeader } from "../../components/AdminHeader/AdminHeader";
import {
  adminButton,
  thinScrollbar,
} from "../../components/AdminMoment/variants";
import { menuButton } from "../../components/GameMenu/variants";
import {
  canSwapWord,
  wordProblem,
  type WordProblem,
} from "../../engine/actions/words";
import { config } from "../../engine/config";
import type { GameState, MessageKey } from "../../engine/types";
import { wordKey } from "../../engine/word";
import { t } from "../../i18n";
import type { Dispatch } from "../../storage/useGame";
import { openTvWindow, useTvConnected } from "../../tv/presence";
import { words as gameWords, type WordEntry } from "../../words";

export interface WordsScreenProps {
  state: GameState;
  dispatch: Dispatch;
}

type Category = WordEntry["category"];

/** In the word list's order, which has every category. */
const categories = [...new Set(gameWords.map((entry) => entry.category))];

/** The field's maxLength stops a longer word, so it needs no text. */
const problemText: Record<WordProblem, MessageKey | null> = {
  empty: "check-words.empty",
  characters: "check-words.characters",
  tooLong: null,
  listed: "check-words.listed",
};

/** Words are saved in lower case; the page shows them as the design does. */
const shown = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

// host-panel-words: the title and the bar stay, the list scrolls between them.
// 1100 px of content; two columns read down, one under 980 px of center.
const page = tv({
  slots: {
    base: "flex h-dvh flex-col overflow-hidden texture-stone font-ui text-cream-145",
    center:
      "@container mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col *:px-[max(20px,(100cqi-1100px)/2)]",
    head: "flex-none pt-3.5 pb-3 [@media(max-height:700px)]:py-2",
    headLine:
      "flex flex-wrap items-center gap-x-5 gap-y-2 border-b-2 border-brass-470 pb-3 [@media(max-height:700px)]:pb-2",
    titles: "min-w-0 flex-[1_1_200px]",
    title:
      "font-title text-[30px]/[34px] font-medium text-cream-130 [@media(max-height:700px)]:text-[26px]/7",
    subtitle: "text-brass-305",
    onlyYou: "flex items-center gap-1.5 text-brass-305 [&>svg]:size-4",
    scroll: [thinScrollbar, "min-h-0 flex-1 overflow-y-auto pt-1 pb-5"],
    list: "grid grid-flow-col grid-cols-2 grid-rows-[repeat(var(--rows),auto)] items-start gap-x-5 gap-y-2 @max-[979px]:flex @max-[979px]:flex-col @max-[979px]:items-stretch",
    more: "mx-auto mt-3",
    bar: "flex flex-none flex-wrap items-center gap-3 border-t-2 border-iron-750 bg-iron-895 py-3.5 [@media(max-height:700px)]:py-2",
    start: "ml-auto max-w-full whitespace-normal",
  },
})();

const row = tv({
  slots: {
    base: "flex min-h-16 items-center gap-x-3 gap-y-2 rounded-lg border-2 bg-linear-to-b from-iron-800 to-iron-870 bg-clip-padding py-2 pr-2.5",
    number: "w-10 flex-none text-right text-xl/6 font-bold text-iron-320",
    text: "min-w-0 flex-1",
    word: "block font-title text-[22px]/[26px] font-medium text-balance wrap-anywhere text-cream-100",
    category: "block text-sm/[18px] text-brass-305",
    // AdminHeader's small outline button.
    button:
      "flex h-8 flex-none cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-iron-685 px-2.5 text-[15px] leading-[1.1] font-bold whitespace-nowrap text-cream-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260 disabled:cursor-default disabled:border-iron-800 disabled:bg-iron-910 disabled:text-iron-440 [&>svg]:size-[17px] [&>svg]:flex-none",
    form: "flex min-w-0 flex-1 flex-wrap gap-2",
    field:
      "min-w-0 rounded-lg border border-ink bg-iron-910 text-cream-100 shadow-well-sm outline-0 focus-visible:outline-2 focus-visible:outline-gold-260 aria-invalid:border-wrong-375 aria-invalid:outline-wrong-375",
    input: "h-11 flex-[1_1_100%] px-3 font-title text-[22px] font-medium",
    select: "h-10 flex-[1_1_130px] px-2 text-base",
    error: "flex-[1_1_100%] text-[15px] text-wrong-265 empty:hidden",
  },
  variants: {
    editing: {
      true: { base: "items-start border-gold-260", number: "leading-11" },
      false: { base: "border-transparent" },
    },
  },
});

function Icon({ d }: { d: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d={d} fill="none" stroke="currentColor" strokeWidth={2.6} />
    </svg>
  );
}

const swapIcon =
  "M20 4v6h-6M4 20v-6h6M5 9a8 8 0 0 1 14-1l1 2M19 15a8 8 0 0 1-14 1l-1-2";
const editIcon = "M4 20l1-5L16 4l4 4L9 19zM13.5 6.5l4 4";

interface Draft {
  index: number;
  word: string;
  category: Category;
  problem: WordProblem | null;
}

/**
 * screens.md, Words page: the game's words before round 1, in split mode.
 * The open row and its error are local; the list is the engine's.
 */
export function WordsScreen({ state, dispatch }: WordsScreenProps) {
  const words = state.words ?? [];
  const { gameEnd } = state.settings;
  const tvConnected = useTvConnected();
  const [draft, setDraft] = useState<Draft | null>(null);
  const editButtons = useRef<(HTMLButtonElement | null)[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const returnTo = useRef<number | null>(null);
  const suggestions = useId();
  const canSwap = canSwapWord(state);
  const rounds = gameEnd.kind === "rounds";

  const editing = draft?.index;
  useEffect(() => {
    if (editing !== undefined) {
      input.current?.focus();
      input.current?.select();
    } else if (returnTo.current !== null) {
      editButtons.current[returnTo.current]?.focus();
      returnTo.current = null;
    }
  }, [editing]);

  const close = () => {
    returnTo.current = draft?.index ?? null;
    setDraft(null);
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!draft) return;
    const problem = wordProblem(words, draft.index, draft.word);
    if (problem) {
      setDraft({ ...draft, problem });
      input.current?.focus();
      return;
    }
    dispatch({
      type: "editWord",
      index: draft.index,
      word: draft.word,
      category: draft.category,
    });
    close();
  };

  const type = (word: string) => {
    if (!draft) return;
    // A word from the game's list brings its category along.
    const key = wordKey(word);
    const known = gameWords.find((entry) => wordKey(entry.word) === key);
    setDraft({
      ...draft,
      word,
      category: known?.category ?? draft.category,
      problem: null,
    });
  };

  const r = row({ editing: false });
  const open = row({ editing: true });
  const error = draft?.problem ? problemText[draft.problem] : null;

  return (
    <div className={page.base()}>
      <AdminHeader
        roundNumber={0}
        gameEnd={gameEnd}
        tvConnected={tvConnected}
        onOpenTv={openTvWindow}
      />
      <main className={page.center()}>
        <div className={page.head()}>
          <div className={page.headLine()}>
            <div className={page.titles()}>
              <h1 className={page.title()}>
                {rounds
                  ? t("check-words.title")
                  : t("check-words.firstWords", { n: words.length })}
              </h1>
              <p className={page.subtitle()}>
                {t(rounds ? "check-words.subtitle" : "check-words.nextDrawn")}
              </p>
            </div>
            <p className={page.onlyYou()}>
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path
                  d="M2 12c5-8 15-8 20 0-5 8-15 8-20 0zM4 21L20 3"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2.4}
                />
              </svg>
              {t("check-words.onlyYou")}
            </p>
          </div>
        </div>
        <div className={page.scroll()}>
          <ol
            aria-label={t("check-words.list")}
            className={page.list()}
            style={{ "--rows": Math.ceil(words.length / 2) } as object}
          >
            {words.map(({ word, category }, index) =>
              draft?.index === index ? (
                <li key={index} className={open.base()}>
                  <span className={open.number()}>{index + 1}</span>
                  <form noValidate className={open.form()} onSubmit={save}>
                    <input
                      ref={input}
                      value={draft.word}
                      onChange={(event) => type(event.target.value)}
                      list={suggestions}
                      autoComplete="off"
                      maxLength={config.maxWordLength}
                      aria-label={t("check-words.wordLabel", { n: index + 1 })}
                      aria-invalid={draft.problem !== null}
                      className={open.field({ class: open.input() })}
                    />
                    <select
                      value={draft.category}
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          category: event.target.value as Category,
                        })
                      }
                      aria-label={t("check-words.category")}
                      className={open.field({ class: open.select() })}
                    >
                      {categories.map((key) => (
                        <option key={key} value={key}>
                          {t(`categories.${key}`)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={close}
                      className={menuButton({ size: "sm", tone: "outline" })}
                    >
                      {t("check-words.cancel")}
                    </button>
                    <button
                      type="submit"
                      className={adminButton({ tone: "gold" })}
                    >
                      {t("check-words.save")}
                    </button>
                    <p role="alert" className={open.error()}>
                      {error && t(error)}
                    </p>
                  </form>
                </li>
              ) : (
                <li key={index} className={r.base()}>
                  <span className={r.number()}>{index + 1}</span>
                  <div className={r.text()}>
                    <b className={r.word()}>{shown(word)}</b>
                    <small className={r.category()}>
                      {t(`categories.${category}`)}
                    </small>
                  </div>
                  <button
                    type="button"
                    disabled={!canSwap}
                    onClick={() => dispatch({ type: "swapWord", index })}
                    aria-label={t("check-words.swapLabel", {
                      word: shown(word),
                    })}
                    className={r.button()}
                  >
                    <Icon d={swapIcon} />
                    {t("check-words.swap")}
                  </button>
                  <button
                    type="button"
                    ref={(el) => {
                      editButtons.current[index] = el;
                    }}
                    onClick={() =>
                      setDraft({
                        index,
                        word: shown(word),
                        category,
                        problem: null,
                      })
                    }
                    aria-label={t("check-words.editLabel", {
                      word: shown(word),
                    })}
                    className={r.button()}
                  >
                    <Icon d={editIcon} />
                    {t("check-words.edit")}
                  </button>
                </li>
              ),
            )}
          </ol>
          {!rounds && (
            <button
              type="button"
              onClick={() => dispatch({ type: "moreWords" })}
              className={menuButton({
                size: "sm",
                tone: "outline",
                class: page.more(),
              })}
            >
              {t("check-words.more", { n: config.wordsPerPage })}
            </button>
          )}
        </div>
        <div className={page.bar()}>
          <button
            type="button"
            onClick={() => dispatch({ type: "backToLobby" })}
            className={menuButton({ size: "sm", tone: "outline" })}
          >
            {t("check-words.back")}
          </button>
          <button
            type="button"
            disabled={draft !== null}
            // It sits where the lobby's Começar was: the second click of a
            // double-click does nothing, and leaves no focus for Enter.
            onMouseDown={(event) => {
              if (event.detail > 1) event.preventDefault();
            }}
            onClick={(event) => {
              if (event.detail <= 1) dispatch({ type: "createGame" });
            }}
            className={adminButton({
              size: "wide",
              tone: "gold",
              disabled: draft !== null,
              class: page.start(),
            })}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="M6 3l15 9-15 9z" fill="currentColor" />
            </svg>
            {t("check-words.start")}
          </button>
        </div>
      </main>
      <datalist id={suggestions}>
        {gameWords.map(({ word, category }) => (
          <option key={word} value={shown(word)}>
            {t(`categories.${category}`)}
          </option>
        ))}
      </datalist>
    </div>
  );
}
