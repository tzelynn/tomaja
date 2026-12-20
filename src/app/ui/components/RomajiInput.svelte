<script lang="ts">
  let {
    value = $bindable(''),
    disabled = false,
    status = 'idle',
    shakeTick = 0,
    onsubmit,
    label = 'Your answer',
  }: {
    value?: string;
    disabled?: boolean;
    status?: 'idle' | 'right' | 'wrong';
    shakeTick?: number;
    onsubmit: () => void;
    label?: string;
  } = $props();
  let input = $state<HTMLInputElement>();
  $effect(() => {
    if (!disabled) input?.focus({ preventScroll: true });
  });
</script>

<form
  class:shake={status === 'wrong'}
  onsubmit={(e) => {
    e.preventDefault();
    if (!disabled && value.trim()) onsubmit();
  }}
>
  <label class="sr-only" for="romaji">{label}</label>
  {#key shakeTick}
    <input
      id="romaji"
      bind:this={input}
      bind:value
      class={status}
      class:nudge={shakeTick > 0 && status === 'idle'}
      {disabled}
      autocomplete="off"
      autocapitalize="off"
      autocorrect="off"
      spellcheck="false"
      inputmode="text"
      enterkeyhint="done"
      placeholder="type romaji…"
    />
  {/key}
  <button type="submit" class="go" disabled={disabled || !value.trim()} aria-label="Check">✓</button>
</form>

<style>
  form {
    display: flex;
    gap: var(--space-2);
    align-items: stretch;
  }
  input {
    flex: 1;
    width: 100%;
    min-width: 0;
    height: 58px;
    border-radius: var(--radius-m);
    border: 2px solid var(--cream-deep);
    background: var(--white);
    box-shadow: inset 0 2px 4px rgba(59, 47, 47, 0.05);
    padding: 0 var(--space-4);
    font-size: 1.45rem;
    font-weight: 700;
    text-align: center;
    letter-spacing: 0.05em;
    transition: border-color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
  }
  input:focus {
    outline: none;
    border-color: var(--sun);
    box-shadow: 0 0 0 4px rgba(255, 201, 77, 0.28);
  }
  input.right {
    border-color: var(--leaf);
    background: var(--leaf-soft);
  }
  input.wrong {
    border-color: var(--tomato);
    background: var(--tomato-soft);
  }
  .shake,
  input.nudge {
    animation: shake 0.36s ease;
  }
  .go {
    width: 60px;
    height: 58px;
    border-radius: var(--radius-m);
    border: none;
    background: var(--leaf-strong);
    color: var(--on-accent);
    font-size: 1.5rem;
    font-weight: 800;
    box-shadow: 0 4px 0 #1f532c;
    flex: none;
    transition: transform 0.1s ease, box-shadow 0.1s ease, opacity 0.15s ease;
  }
  .go:active:not(:disabled) {
    transform: translateY(3px);
    box-shadow: 0 1px 0 #1f532c;
  }
  .go:disabled {
    opacity: 0.4;
    box-shadow: none;
    cursor: default;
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
</style>
