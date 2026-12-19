<!--
  One recall question of any type. Reports the result once the learner moves on.
  Grading (spec §4.2): wrong → again; hint or second try → hard; right → good.
-->
<script lang="ts">
  import type { Question } from '../../engine/exercises';
  import { checkAnswer, type AnswerResult } from '../../engine/grading';
  import { play, stop } from '../../audio/play';
  import { playCorrect, playRetry, playWrong } from '../../audio/sfx';
  import { app } from '../../store/progress.svelte';
  import { isInteractiveTarget, shouldIgnoreShortcut } from '../keyboard';
  import ChoiceGrid from './ChoiceGrid.svelte';
  import RomajiInput from './RomajiInput.svelte';
  import TileBuilder from './TileBuilder.svelte';
  import SpeakerButton from './SpeakerButton.svelte';
  import SentenceView from './SentenceView.svelte';
  import Button from './Button.svelte';

  const PROMPT_AUDIO_DELAY_MS = 360;
  const REVEAL_AUDIO_DELAY_MS = 220;
  const MIN_DWELL_MS = 780;
  const POST_AUDIO_PAUSE_MS = 450;

  let {
    question: q,
    hintAllowed = true,
    streak = 0,
    onanswer,
    oncontinue,
  }: {
    question: Question;
    hintAllowed?: boolean;
    streak?: number;
    /** Called as soon as the answer is known (for Toma's reaction). */
    onanswer?: (correct: boolean) => void;
    oncontinue: (r: AnswerResult) => void;
  } = $props();

  let picked = $state<number | null>(null);
  let typed = $state('');
  let attempts = $state(0);
  let usedHint = $state(false);
  let showHint = $state(false);
  let finished = $state<null | boolean>(null);
  let retryMsg = $state(false);
  let shakeTick = $state(0);
  let autoPaused = $state(false);
  let revealEl = $state<HTMLDivElement>();

  let promptTimer: ReturnType<typeof setTimeout> | null = null;
  let revealTimer: ReturnType<typeof setTimeout> | null = null;
  let autoTimer: ReturnType<typeof setTimeout> | null = null;
  let gen = 0;

  const item = $derived(app.item(q.itemId));
  const hint = $derived.by(() => {
    const it = item;
    if (q.hint) return q.hint;
    if (!it) return '';
    if (it.kind === 'kana' || it.kind === 'rule') return it.mnemonic;
    if (it.kind === 'vocab') return q.mode === 'word-meaning' ? it.romaji : `${it.romaji} — starts with ${[...it.jp][0]}`;
    return it.explain;
  });

  function clearTimers() {
    if (promptTimer) clearTimeout(promptTimer);
    if (revealTimer) clearTimeout(revealTimer);
    if (autoTimer) clearTimeout(autoTimer);
    promptTimer = null;
    revealTimer = null;
    autoTimer = null;
  }

  function cancelPromptAudio() {
    if (promptTimer) {
      clearTimeout(promptTimer);
      promptTimer = null;
    }
  }

  function pauseAutoAdvance() {
    autoPaused = true;
    if (autoTimer) {
      clearTimeout(autoTimer);
      autoTimer = null;
    }
  }

  $effect(() => {
    // New question: reset local state and schedule prompt audio after the slide-in settles.
    const current = q;
    gen++;
    clearTimers();
    picked = null;
    typed = '';
    attempts = 0;
    usedHint = false;
    showHint = false;
    finished = null;
    retryMsg = false;
    shakeTick = 0;
    autoPaused = false;
    if (current.prompt.listen && current.prompt.audio) {
      const audio = current.prompt.audio;
      const myGen = gen;
      promptTimer = setTimeout(() => {
        promptTimer = null;
        if (myGen === gen && finished === null) void play(audio);
      }, PROMPT_AUDIO_DELAY_MS);
    }
    return () => {
      gen++;
      clearTimers();
    };
  });

  function finish(correct: boolean) {
    cancelPromptAudio();
    finished = correct;
    onanswer?.(correct);

    // 1. Instant Duolingo-style feedback chime / soft wrong tone.
    if (correct) playCorrect(streak + 1);
    else playWrong();

    // 2. Speak the reveal pronunciation right after the chime attack so they never clash.
    const myGen = gen;
    const minDwell = new Promise<void>((r) => setTimeout(r, MIN_DWELL_MS));
    const revealPlayed = new Promise<void>((resolve) => {
      revealTimer = setTimeout(() => {
        revealTimer = null;
        if (myGen !== gen) {
          resolve();
          return;
        }
        void play(q.revealAudio).finally(resolve);
      }, REVEAL_AUDIO_DELAY_MS);
    });

    // 3. Auto-advance on correct answers only after BOTH audio and minimum visual dwell complete,
    //    plus a comfortable pause (unless the learner tapped replay or pressed Continue early).
    if (correct) {
      void Promise.all([revealPlayed, minDwell]).then(() => {
        if (myGen !== gen || autoPaused) return;
        autoTimer = setTimeout(() => {
          autoTimer = null;
          if (myGen === gen && !autoPaused) next();
        }, POST_AUDIO_PAUSE_MS);
      });
    }
  }

  function next() {
    gen++;
    clearTimers();
    stop();
    if (finished === null) return;
    oncontinue({ correct: finished, usedHint, attempts: Math.max(1, attempts) });
  }

  function pick(i: number) {
    if (finished !== null) return;
    picked = i;
    attempts = 1;
    finish(checkAnswer(q, i));
  }

  function submitTyped() {
    if (finished !== null) return;
    attempts++;
    const ok = checkAnswer(q, typed);
    if (ok) finish(true);
    else if (attempts < 2) {
      playRetry();
      retryMsg = true;
      shakeTick++;
      typed = '';
    } else finish(false);
  }

  function submitTiles(answer: string[]) {
    if (finished !== null) return;
    attempts = 1;
    finish(checkAnswer(q, answer));
  }

  $effect(() => {
    if (finished !== null && revealEl) {
      revealEl.querySelector<HTMLButtonElement>('button.btn')?.focus({ preventScroll: true });
    }
  });

  function onkeydown(e: KeyboardEvent) {
    if (shouldIgnoreShortcut(e)) return;
    const key = e.key.toLowerCase();
    if (finished !== null) {
      if ((e.key === 'Enter' || e.key === ' ') && !isInteractiveTarget(e.target)) {
        e.preventDefault();
        next();
      } else if (key === 'r' && q.revealAudio) {
        e.preventDefault();
        pauseAutoAdvance();
        void play(q.revealAudio);
      }
      return;
    }
    if (q.type === 'type') return;
    if ((key === 'h' || e.key === '?') && hintAllowed && hint && !showHint) {
      e.preventDefault();
      showHint = true;
      usedHint = true;
    } else if (key === 'r' && q.prompt.audio) {
      e.preventDefault();
      cancelPromptAudio();
      void play(q.prompt.audio);
    }
  }
</script>

<svelte:window {onkeydown} />

<section
  class="question"
  class:answered={finished !== null}
  class:has-note={!!q.revealNote}
  aria-labelledby="q-instruction"
  data-answer={q.type === 'type' ? q.expected : q.type === 'tiles' ? JSON.stringify(q.answer) : undefined}
>
  <h2 id="q-instruction" class="instruction">{q.instruction}</h2>

  <div class="prompt" class:listen={q.prompt.listen}>
    {#if q.prompt.listen}
      <SpeakerButton reading={q.prompt.audio ?? ''} size={96} label="Play the sound again" onplay={cancelPromptAudio} />
      <p class="listen-hint muted">Tap to hear again <kbd class="kbd-inline" aria-hidden="true">R</kbd></p>
    {:else if q.prompt.sentence}
      <SentenceView
        tiles={q.prompt.sentence.tiles}
        glosses={q.prompt.sentence.glosses}
        blank={q.prompt.sentence.blank}
        highlight={q.prompt.sentence.highlight}
        revealed={finished !== null}
      />
      {#if q.prompt.romaji}<p class="romaji-help"><span lang="ja">{q.prompt.sentence.tiles[q.prompt.sentence.highlight ?? -1] ?? ''}</span> {q.prompt.romaji}</p>{/if}
      {#if q.prompt.en}<p class="en">{q.prompt.en}</p>{/if}
    {:else}
      {#if q.prompt.ja}
        <p class="ja" class:long={q.prompt.ja.length > 2} lang="ja">{q.prompt.ja}</p>
      {/if}
      {#if q.prompt.romaji}<p class="romaji-help">{q.prompt.romaji}</p>{/if}
      {#if q.prompt.en}<p class="en big">{q.prompt.en}</p>{/if}
    {/if}
  </div>

  <div class="answer-area">
    {#if q.type === 'choice'}
      <ChoiceGrid options={q.options} answer={q.answer} {picked} disabled={finished !== null} onpick={pick} />
    {:else if q.type === 'type'}
      <RomajiInput
        bind:value={typed}
        disabled={finished !== null}
        status={finished === null ? 'idle' : finished ? 'right' : 'wrong'}
        {shakeTick}
        onsubmit={submitTyped}
        label="Type the reading in romaji"
      />
      {#if retryMsg && finished === null}<p class="retry" role="status">Not quite — try once more</p>{/if}
    {:else}
      <TileBuilder
        tiles={q.tiles}
        spaced={q.mode === 'order-sentence'}
        disabled={finished !== null}
        status={finished === null ? 'idle' : finished ? 'right' : 'wrong'}
        onsubmit={submitTiles}
      />
    {/if}
  </div>

  {#if finished === null && hintAllowed && hint}
    <div class="hint-area">
      {#if showHint}
        <p class="hint" role="note"><span class="tag">Plant label</span>{hint}</p>
      {:else}
        <button
          class="hint-btn"
          onclick={() => {
            showHint = true;
            usedHint = true;
          }}>Peek at the plant label <kbd class="kbd-inline" aria-hidden="true">H</kbd></button
        >
      {/if}
    </div>
  {/if}
</section>

{#if finished !== null}
  <div class="reveal" bind:this={revealEl} class:right={finished} role="status" aria-live="polite">
    <div class="reveal-inner">
      <div class="reveal-head">
        <span class="badge" aria-hidden="true">
          {#if finished}
            <svg viewBox="0 0 20 20" width="16" height="16"><path d="M4.5 10.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
          {:else}
            <svg viewBox="0 0 20 20" width="16" height="16"><path d="M5.5 5.5l9 9M14.5 5.5l-9 9" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" /></svg>
          {/if}
        </span>
        <div class="reveal-copy">
          <p class="verdict">{finished ? (usedHint || attempts > 1 ? 'Got it!' : 'Lovely!') : 'Not this time'}</p>
          {#if !finished && q.type === 'choice' && picked !== null && picked !== q.answer && q.notes}
            <p class="picked">You picked <span lang="ja">{q.notes[picked]}</span></p>
          {/if}
          <p class="reveal-text" lang="ja">{q.revealText}</p>
          {#if q.revealNote}<p class="reveal-note" lang="ja">{q.revealNote}</p>{/if}
        </div>
        <SpeakerButton reading={q.revealAudio} size={46} onplay={pauseAutoAdvance} />
      </div>
      <Button wide variant={finished ? 'leaf' : 'primary'} onclick={next} shortcut="↵">Continue</Button>
    </div>
  </div>
{/if}

<style>
  .question {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
  .question.answered {
    padding-bottom: 196px;
  }
  .question.answered.has-note {
    padding-bottom: 236px;
  }
  .instruction {
    font-size: var(--text-m);
    color: var(--ink-soft);
    text-align: center;
    font-weight: 700;
  }
  .prompt {
    background: var(--white);
    border: 2px solid var(--cream-deep);
    border-radius: var(--radius-m);
    box-shadow: var(--shadow);
    padding: var(--space-5) var(--space-4);
    display: grid;
    justify-items: center;
    gap: var(--space-2);
    min-height: 152px;
    align-content: center;
    text-align: center;
  }
  .listen-hint {
    font-size: var(--text-s);
    font-weight: 700;
    margin-top: var(--space-1);
  }
  .ja {
    font-size: var(--specimen);
    line-height: 1;
    font-weight: 700;
  }
  .ja.long {
    font-size: clamp(44px, 14vw, 76px);
  }
  .romaji-help {
    color: var(--ink-soft);
    font-weight: 700;
    letter-spacing: 0.05em;
  }
  .en.big {
    font-size: var(--text-xl);
    font-weight: 800;
  }
  .answer-area {
    display: grid;
    /* Not auto: that would grow to a text input's default width and run off a phone screen. */
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-2);
  }
  .retry {
    text-align: center;
    color: var(--tomato-ink);
    font-weight: 700;
  }
  .hint-area {
    margin-top: auto;
    display: grid;
    padding-top: var(--space-2);
  }
  .hint-btn {
    justify-self: center;
    background: none;
    border: none;
    color: var(--ink-soft);
    text-decoration: underline;
    text-underline-offset: 3px;
    min-height: var(--tap);
    font-weight: 700;
    font-size: var(--text-s);
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .kbd-inline {
    display: inline-grid;
    place-items: center;
    min-width: 20px;
    height: 20px;
    padding: 0 5px;
    border-radius: 5px;
    border: 1.5px solid var(--cream-deep);
    background: var(--white);
    color: var(--ink-soft);
    font: inherit;
    font-size: 0.7rem;
    font-weight: 800;
    line-height: 1;
    text-decoration: none;
  }
  @media (hover: none) {
    .kbd-inline {
      display: none;
    }
  }
  .hint {
    background: var(--sun-soft);
    border: 2px solid #f5dfa0;
    border-radius: var(--radius-m);
    padding: var(--space-3) var(--space-4);
  }
  .tag {
    display: block;
    font-size: 0.7rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--ink-soft);
    margin-bottom: 2px;
  }

  /* Duolingo-inspired anchored bottom feedback sheet */
  .reveal {
    position: fixed;
    inset: auto 0 0 0;
    z-index: 20;
    background: var(--tomato-soft);
    border-top: 2px solid var(--tomato);
    box-shadow: 0 -8px 28px rgba(59, 47, 47, 0.14);
    padding: var(--space-4) max(var(--space-4), env(safe-area-inset-right)) calc(var(--space-4) + env(safe-area-inset-bottom))
      max(var(--space-4), env(safe-area-inset-left));
    animation: slideUp 0.28s var(--spring);
  }
  .reveal.right {
    background: var(--leaf-soft);
    border-top-color: var(--leaf);
  }
  .reveal-inner {
    max-width: var(--column);
    margin: 0 auto;
    display: grid;
    gap: var(--space-3);
  }
  .reveal-head {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }
  .badge {
    width: 34px;
    height: 34px;
    border-radius: var(--radius-full);
    background: var(--tomato-strong);
    color: var(--white);
    display: grid;
    place-items: center;
    flex: none;
  }
  .reveal.right .badge {
    background: var(--leaf-strong);
  }
  .reveal-copy {
    flex: 1;
    min-width: 0;
    display: grid;
    gap: 2px;
  }
  .verdict {
    font-weight: 800;
    font-size: var(--text-l);
    color: #95261c;
    line-height: 1.2;
  }
  .reveal.right .verdict {
    color: #1d562b;
  }
  .reveal-text {
    font-size: var(--text-m);
    font-weight: 700;
    color: var(--ink);
  }
  .reveal-note {
    font-size: var(--text-s);
    font-weight: 600;
    color: var(--ink);
  }
  .picked {
    font-size: var(--text-s);
    color: #5a3d39;
    font-weight: 600;
  }
  @keyframes slideUp {
    from {
      transform: translateY(100%);
      opacity: 0.4;
    }
  }
</style>
