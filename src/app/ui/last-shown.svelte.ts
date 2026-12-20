import type { Attachment } from 'svelte/attachments';

/** What each bar last showed. Memory only, for this page session: never persisted or synced. */
const memory = new Map<string, unknown>();

/**
 * Lets a progress bar grow from where the learner last saw it. Until the attached element scrolls
 * into view, `value` is the snapshot from the last time it was shown; then it switches to the
 * current value, so the bar's CSS width transition eases the change in. On the first view of a page
 * load there's no snapshot, so `value` is current from the start and nothing animates. The global
 * reduced-motion rule turns the transition off.
 *
 * Create it during component initialisation (it registers an effect).
 */
export class LastShown<T> {
  #revealed = $state(false);
  readonly #key: string;
  readonly #current: () => T;

  constructor(key: string, current: () => T) {
    this.#key = key;
    this.#current = current;
    $effect(() => {
      if (this.#revealed) memory.set(key, current());
    });
  }

  get value(): T {
    if (this.#revealed) return this.#current();
    return memory.has(this.#key) ? (memory.get(this.#key) as T) : this.#current();
  }

  /** Attach to the element whose coming into view starts the change. */
  readonly reveal: Attachment<Element> = (el) => {
    let frame = 0;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        // A frame later, so the old widths are painted before the new ones transition in.
        frame = requestAnimationFrame(() => (this.#revealed = true));
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
    };
  };
}
