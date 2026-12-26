<!-- Introducing a new item (Planting step 1): character, sound, mnemonic, stroke order. -->
<script lang="ts">
  import type { Item } from '../../../shared/content-types';
  import { readingOf } from '../../../shared/content-types';
  import { play, stop } from '../../audio/play';
  import { isInteractiveTarget, shouldIgnoreShortcut } from '../keyboard';
  import Button from './Button.svelte';
  import SpeakerButton from './SpeakerButton.svelte';
  import StrokeOrder from './StrokeOrder.svelte';
  import SentenceView from './SentenceView.svelte';
  import { sentenceGlosses } from '../../engine/sentence';
  import { app } from '../../store/progress.svelte';

  const AUTO_PLAY_DELAY_MS = 360;

  let { item, again = false, onnext }: { item: Item; again?: boolean; onnext: () => void } = $props();
  let showStrokes = $state(false);
  let audioTimer: ReturnType<typeof setTimeout> | null = null;

  function cancelAutoPlay() {
    if (audioTimer) {
      clearTimeout(audioTimer);
      audioTimer = null;
    }
  }

  $effect(() => {
    const reading = readingOf(item);
    showStrokes = item.kind === 'kana' && !again;
    cancelAutoPlay();
    // Brief pause so the card finishes sliding in before speaking (spec L6).
    audioTimer = setTimeout(() => {
      audioTimer = null;
      void play(reading);
    }, AUTO_PLAY_DELAY_MS);
    return () => cancelAutoPlay();
  });

  function proceed() {
    cancelAutoPlay();
    stop();
    onnext();
  }

  function onkeydown(e: KeyboardEvent) {
    if (shouldIgnoreShortcut(e)) return;
    if ((e.key === 'Enter' || e.key === ' ') && !isInteractiveTarget(e.target)) {
      e.preventDefault();
      proceed();
    } else if (e.key.toLowerCase() === 'r') {
      e.preventDefault();
      cancelAutoPlay();
      void play(readingOf(item));
    }
  }
</script>

<svelte:window {onkeydown} />

<article class="intro" aria-labelledby="intro-title">
  <div class="body">
    {#if again}<p class="again">Let's look at this one again</p>{/if}
    {#if item.kind === 'kana'}
      <p class="kind">New {item.script === 'hira' ? 'hiragana' : 'katakana'}</p>
      <div class="card">
        <h2 id="intro-title" class="specimen" lang="ja">{item.char}</h2>
        <div class="sound">
          <span class="romaji">{item.romaji}</span>
          <SpeakerButton reading={readingOf(item)} onplay={cancelAutoPlay} />
        </div>
      </div>
      <div class="label" role="note"><span class="tag">Plant label</span>{item.mnemonic}</div>
      {#if showStrokes}
        <StrokeOrder text={item.char} size={item.char.length > 1 ? 116 : 144} />
      {:else}
        <button class="link" onclick={() => (showStrokes = true)}>How to write it</button>
      {/if}
    {:else if item.kind === 'rule'}
      <p class="kind">New rule</p>
      <div class="card">
        <h2 id="intro-title" class="specimen" lang="ja">{item.char}</h2>
        <p class="title">{item.title}</p>
      </div>
      <p class="explain">{item.explain}</p>
      <div class="label" role="note"><span class="tag">Plant label</span>{item.mnemonic}</div>
      <ul class="examples">
        {#each item.examples.slice(0, 3) as ex}
          <li>
            <span lang="ja" class="ex-jp">{ex.jp}</span>
            <span class="muted">{ex.romaji}</span>
            <SpeakerButton reading={ex.jp} size={40} onplay={cancelAutoPlay} />
          </li>
        {/each}
      </ul>
    {:else if item.kind === 'vocab'}
      <p class="kind">New word</p>
      <div class="card">
        <h2 id="intro-title" class="word" lang="ja">{item.jp}</h2>
        <div class="sound">
          <span class="romaji">{item.romaji}</span>
          <SpeakerButton reading={item.reading} onplay={cancelAutoPlay} />
        </div>
        <p class="meaning">{item.meaning}</p>
      </div>
      {#if item.sentences?.[0]}
        {@const ex = item.sentences[0]}
        <div class="in-use">
          <span class="tag">In a sentence</span>
          <SentenceView size="s" tiles={ex.tiles} glosses={sentenceGlosses(app.content, ex.tiles)} highlight={ex.tiles.indexOf(item.jp)} />
          <p class="muted ex-en">{ex.en}</p>
        </div>
      {/if}
    {:else}
      <p class="kind">New grammar</p>
      <div class="card">
        <h2 id="intro-title" class="title" lang="ja">{item.title}</h2>
        <p class="explain">{item.explain}</p>
      </div>
      <ul class="examples">
        {#each item.examples.slice(0, 3) as ex}
          <li class="sentence">
            <span lang="ja" class="ex-jp">{ex.tiles.join(' ')}</span>
            <span class="muted">{ex.en}</span>
            <SpeakerButton reading={ex.reading} size={40} onplay={cancelAutoPlay} />
          </li>
        {/each}
      </ul>
    {/if}
  </div>
  <div class="dock"><Button wide onclick={proceed} shortcut="↵">Got it</Button></div>
</article>

<style>
  .intro {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
  .body {
    flex: 1;
    display: grid;
    gap: var(--space-3);
    justify-items: center;
    align-content: center;
    text-align: center;
  }
  .card {
    width: 100%;
    background: var(--white);
    border: 2px solid var(--cream-deep);
    border-radius: var(--radius-m);
    box-shadow: var(--shadow);
    padding: var(--space-5) var(--space-4);
    display: grid;
    gap: var(--space-3);
    justify-items: center;
  }
  .kind,
  .again {
    font-size: var(--text-s);
    font-weight: 800;
    color: var(--leaf-ink);
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }
  .again {
    color: var(--tomato-ink);
  }
  .specimen {
    font-size: var(--specimen);
    line-height: 1;
    font-weight: 700;
    animation: grow 0.42s var(--spring);
  }
  .word {
    font-size: clamp(48px, 15vw, 84px);
    line-height: 1.1;
    animation: grow 0.42s var(--spring);
  }
  .sound {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }
  .romaji {
    font-size: var(--text-xl);
    font-weight: 800;
  }
  .meaning {
    font-size: var(--text-xl);
    font-weight: 800;
    color: var(--tomato-ink);
  }
  .title {
    font-size: var(--text-xl);
  }
  .explain {
    max-width: 36ch;
  }
  .label {
    width: 100%;
    background: var(--sun-soft);
    border: 2px solid var(--sun-line);
    border-radius: var(--radius-m);
    padding: var(--space-3) var(--space-4);
    max-width: 44ch;
    position: relative;
    text-align: left;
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
  .in-use {
    width: 100%;
    max-width: 44ch;
    display: grid;
    gap: var(--space-1);
    text-align: left;
    background: var(--white);
    border: 2px solid var(--cream-deep);
    border-radius: var(--radius-m);
    padding: var(--space-3) var(--space-4);
  }
  .ex-en {
    font-size: var(--text-s);
  }
  .examples {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    gap: var(--space-2);
    width: 100%;
  }
  .examples li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    background: var(--white);
    border: 2px solid var(--cream-deep);
    border-radius: var(--radius-s);
    padding: var(--space-2) var(--space-3);
    text-align: left;
  }
  .sentence {
    flex-wrap: wrap;
  }
  .sentence .muted {
    flex-basis: 100%;
    order: 3;
    font-size: var(--text-s);
  }
  .ex-jp {
    font-size: var(--text-l);
    font-weight: 700;
  }
  .link {
    background: none;
    border: none;
    color: var(--tomato-ink);
    font-weight: 700;
    text-decoration: underline;
    min-height: var(--tap);
  }
  @media (max-height: 700px) {
    .intro,
    .body {
      gap: var(--space-2);
    }
    .card {
      padding: var(--space-3) var(--space-4);
      gap: var(--space-2);
    }
  }
  @keyframes grow {
    from {
      transform: scale(0.72);
      opacity: 0;
    }
  }
</style>
