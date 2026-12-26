<script lang="ts">
  import type { Option } from '../../engine/exercises';
  import { shouldIgnoreShortcut } from '../keyboard';
  let {
    options,
    answer,
    picked = null,
    disabled = false,
    onpick,
  }: { options: Option[]; answer: number; picked?: number | null; disabled?: boolean; onpick: (i: number) => void } = $props();

  function onkeydown(e: KeyboardEvent) {
    if (disabled || shouldIgnoreShortcut(e)) return;
    if (e.key >= '1' && e.key <= '9') {
      const n = Number(e.key);
      if (n <= options.length) {
        e.preventDefault();
        onpick(n - 1);
      }
    }
  }
</script>

<svelte:window {onkeydown} />

<div class="grid" class:long={options.some((o) => o.label.length > 6)} role="group" aria-label="Answers">
  {#each options as opt, i}
    <button
      class="opt"
      class:right={picked !== null && i === answer}
      class:wrong={picked === i && i !== answer}
      lang={opt.ja ? 'ja' : 'en'}
      data-correct={i === answer ? '' : undefined}
      class:ja={opt.ja}
      disabled={disabled && picked !== null && i !== answer && i !== picked}
      aria-disabled={disabled}
      onclick={() => !disabled && onpick(i)}
    >
      <span class="key" aria-hidden="true">{i + 1}</span>
      <span class="lbl">{opt.label}</span>
    </button>
  {/each}
</div>

<style>
  .grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-3);
  }
  .grid.long {
    grid-template-columns: 1fr;
  }
  .opt {
    position: relative;
    min-height: 68px;
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-m);
    border: 2px solid var(--cream-deep);
    background: var(--white);
    font-size: var(--text-l);
    font-weight: 700;
    box-shadow: 0 4px 0 var(--cream-deep);
    display: flex;
    align-items: center;
    justify-content: center;
    transition: transform 0.1s ease, box-shadow 0.1s ease, background 0.18s ease, border-color 0.18s ease, opacity 0.2s ease;
  }
  .opt.ja {
    font-size: 2rem;
  }
  @media (hover: hover) {
    .opt:hover:not(:disabled):not([aria-disabled='true']) {
      border-color: var(--soil);
      background: var(--cream);
    }
  }
  .opt:active:not(:disabled):not([aria-disabled='true']) {
    transform: translateY(3px);
    box-shadow: 0 1px 0 var(--cream-deep);
  }
  .key {
    position: absolute;
    top: 8px;
    left: 10px;
    width: 22px;
    height: 22px;
    border-radius: 6px;
    border: 1.5px solid var(--cream-deep);
    background: var(--cream);
    display: grid;
    place-items: center;
    font-size: 0.72rem;
    color: var(--ink-soft);
    font-weight: 700;
  }
  .right {
    background: var(--leaf-soft);
    border-color: var(--leaf);
    box-shadow: 0 4px 0 #3a7f48;
    animation: pop 0.36s var(--spring);
  }
  .right .key {
    border-color: var(--leaf);
    background: var(--white);
    color: var(--leaf-ink);
  }
  .wrong {
    background: var(--tomato-soft);
    border-color: var(--tomato);
    box-shadow: 0 4px 0 #c4372a;
    animation: shake 0.36s ease;
  }
  .wrong .key {
    border-color: var(--tomato);
    background: var(--white);
    color: var(--tomato-ink);
  }
  .opt:disabled {
    opacity: 0.4;
    box-shadow: 0 2px 0 var(--cream-deep);
  }
  @keyframes pop {
    0% {
      transform: scale(1);
    }
    45% {
      transform: scale(1.045);
    }
    100% {
      transform: scale(1);
    }
  }
  @keyframes shake {
    0%,
    100% {
      transform: translateX(0);
    }
    20% {
      transform: translateX(-6px);
    }
    45% {
      transform: translateX(6px);
    }
    70% {
      transform: translateX(-4px);
    }
    88% {
      transform: translateX(3px);
    }
  }
  /* Short screens: four stacked answers still fit under a sentence. */
  @media (max-height: 700px) {
    .grid {
      gap: var(--space-2);
    }
    .grid.long .opt {
      min-height: 56px;
      padding-block: var(--space-2);
    }
  }
  @media (hover: none) {
    .key {
      display: none;
    }
  }
</style>
