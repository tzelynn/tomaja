<script lang="ts">
  import type { Snippet } from 'svelte';
  import { playTap } from '../../audio/sfx';

  let {
    variant = 'primary',
    type = 'button',
    disabled = false,
    wide = false,
    silent = false,
    onclick,
    children,
    ...rest
  }: {
    variant?: 'primary' | 'quiet' | 'leaf' | 'danger';
    type?: 'button' | 'submit';
    disabled?: boolean;
    wide?: boolean;
    silent?: boolean;
    onclick?: (e: MouseEvent) => void;
    children: Snippet;
    [k: string]: unknown;
  } = $props();

  function handleClick(e: MouseEvent) {
    if (!disabled && !silent) playTap();
    onclick?.(e);
  }
</script>

<button class="btn {variant}" class:wide {type} {disabled} onclick={handleClick} {...rest}>{@render children()}</button>

<style>
  .btn {
    min-height: 52px;
    padding: 0 var(--space-5);
    border-radius: var(--radius-full);
    border: none;
    font-weight: 800;
    font-size: var(--text-m);
    letter-spacing: 0.01em;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    transition: transform 0.1s ease, box-shadow 0.1s ease, filter 0.15s ease, background 0.15s ease;
  }
  @media (hover: hover) {
    .btn:hover:not(:disabled) {
      filter: brightness(1.04);
    }
    .quiet:hover:not(:disabled) {
      background: #fffaf3;
      border-color: var(--tomato);
    }
  }
  .wide {
    width: 100%;
  }
  .primary {
    background: var(--tomato-strong);
    color: var(--white);
    box-shadow: 0 4px 0 #95261c;
  }
  .primary:active:not(:disabled) {
    transform: translateY(3px);
    box-shadow: 0 1px 0 #95261c;
  }
  .leaf {
    background: var(--leaf-strong);
    color: var(--white);
    box-shadow: 0 4px 0 #1f532c;
  }
  .leaf:active:not(:disabled) {
    transform: translateY(3px);
    box-shadow: 0 1px 0 #1f532c;
  }
  .quiet {
    background: var(--white);
    color: var(--tomato-ink);
    border: 2px solid var(--tomato-soft);
    box-shadow: 0 3px 0 var(--tomato-soft);
  }
  .quiet:active:not(:disabled) {
    transform: translateY(2px);
    box-shadow: 0 1px 0 var(--tomato-soft);
  }
  .danger {
    background: var(--white);
    color: var(--tomato-ink);
    border: 2px solid var(--tomato-ink);
    box-shadow: 0 3px 0 var(--tomato-soft);
  }
  .danger:active:not(:disabled) {
    transform: translateY(2px);
    box-shadow: 0 1px 0 var(--tomato-soft);
  }
  .btn:disabled {
    opacity: 0.48;
    cursor: default;
    box-shadow: none;
    transform: none;
  }
</style>
