import { files, startIn, type Cue, type SoundName } from "./cues";

/** Made in the first gesture, since a browser lets only that one play. */
let player: {
  context: AudioContext;
  /** Null for a file that failed: it stays silent. */
  sounds: Record<SoundName, Promise<AudioBuffer | null>>;
} | null = null;

function prepare() {
  if (player) {
    if (player.context.state !== "running") void player.context.resume();
    return;
  }
  const context = new AudioContext();
  const load = async (url: string) => {
    try {
      const response = await fetch(url);
      return await context.decodeAudioData(await response.arrayBuffer());
    } catch {
      return null;
    }
  };
  player = {
    context,
    sounds: Object.fromEntries(
      Object.entries(files).map(([name, url]) => [name, load(url)]),
    ) as Record<SoundName, Promise<AudioBuffer | null>>,
  };
}

// `pointerdown` is a gesture for a mouse only. For a touch, `pointerup` still comes before the click.
const gestures = ["pointerdown", "pointerup", "keydown"] as const;

/** Gets the player ready on the host's clicks and keys, until the result is called. */
export function prepareOnGesture(): () => void {
  // Its own listener, so one caller's cleanup never removes another's.
  const listener = () => prepare();
  for (const type of gestures) window.addEventListener(type, listener, true);
  return () => {
    for (const type of gestures)
      window.removeEventListener(type, listener, true);
  };
}

/** A sound due this soon counts as playing: a countdown's end removes the countdown as its buzzer starts. */
const DUE_SECONDS = 0.05;

/**
 * Plays each sound at its time from now. The result cancels those still to
 * come; one already playing rings out, since cutting it would click.
 */
export function playSounds(cues: Cue[]): () => void {
  if (!player) return () => {};
  const { context, sounds } = player;
  const from = performance.now();
  const started: { source: AudioBufferSourceNode; at: number }[] = [];
  let stopped = false;

  const start = async ({ name, at, speed }: Cue) => {
    const [buffer] = await Promise.all([sounds[name], context.resume()]);
    const delay = startIn(at, (performance.now() - from) / 1000);
    if (stopped || !buffer || delay === null) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = speed;
    source.connect(context.destination);
    const startsAt = context.currentTime + delay;
    source.start(startsAt);
    started.push({ source, at: startsAt });
  };
  for (const cue of cues) void start(cue);

  return () => {
    stopped = true;
    for (const { source, at } of started)
      if (at > context.currentTime + DUE_SECONDS) source.disconnect();
  };
}
