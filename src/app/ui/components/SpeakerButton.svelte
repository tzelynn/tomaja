<script lang="ts">
  import { canPlay, play } from '../../audio/play';
  import { app } from '../../store/progress.svelte';

  let {
    reading,
    size = 48,
    label = 'Play pronunciation',
    onplay,
  }: { reading: string; size?: number; label?: string; onplay?: () => void } = $props();

  // Re-check when settings change (audio on/off).
  const available = $derived((app.version, app.settings.audio, canPlay(reading)));
  let playing = $state(false);
  let seq = 0;

  async function onclick() {
    onplay?.();
    const id = ++seq;
    playing = true;
    const minPulse = new Promise((r) => setTimeout(r, 340));
    await Promise.all([play(reading), minPulse]);
    if (id === seq) playing = false;
  }
</script>

{#if available}
  <button class="speaker" class:playing class:large={size >= 72} style:--s="{size}px" aria-label={label} {onclick}>
    <svg viewBox="0 0 24 24" width={size * 0.5} height={size * 0.5} aria-hidden="true">
      <path d="M4 9h3l5-4v14l-5-4H4z" fill="currentColor" />
      <path class="wave1" d="M15.5 8.5a5 5 0 0 1 0 7" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" />
      <path class="wave2" d="M18 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" />
    </svg>
  </button>
{/if}

<style>
  .speaker {
    position: relative;
    width: var(--s);
    height: var(--s);
    min-width: var(--tap);
    min-height: var(--tap);
    border-radius: var(--radius-full);
    border: 2px solid var(--sun-line);
    background: var(--sun-soft);
    color: var(--ink);
    box-shadow: 0 3px 0 var(--sun-edge);
    display: inline-grid;
    place-items: center;
    flex: none;
    transition: transform 0.12s var(--spring), background 0.15s ease, box-shadow 0.1s ease;
  }
  .speaker.large {
    border-width: 3px;
    box-shadow: 0 5px 0 var(--sun-edge);
  }
  @media (hover: hover) {
    .speaker:hover {
      background: color-mix(in srgb, var(--sun-soft), var(--sun) 25%);
    }
  }
  .speaker:active {
    transform: translateY(2px);
    box-shadow: 0 1px 0 var(--sun-edge);
  }
  .playing {
    background: var(--sun);
    border-color: #dfa728;
    transform: scale(1.06);
  }
  .playing::after {
    content: '';
    position: absolute;
    inset: -6px;
    border-radius: inherit;
    border: 3px solid var(--sun);
    opacity: 0;
    animation: ripple 0.9s ease-out infinite;
    pointer-events: none;
  }
  .playing .wave1 {
    animation: pulse 0.55s ease-in-out infinite alternate;
  }
  .playing .wave2 {
    animation: pulse 0.55s ease-in-out 0.18s infinite alternate;
  }
  @keyframes ripple {
    0% {
      transform: scale(0.92);
      opacity: 0.7;
    }
    100% {
      transform: scale(1.22);
      opacity: 0;
    }
  }
  @keyframes pulse {
    from {
      opacity: 0.35;
    }
    to {
      opacity: 1;
    }
  }
</style>
