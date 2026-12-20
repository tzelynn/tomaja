<script lang="ts">
  import { shouldIgnoreShortcut } from '../keyboard';
  import { go, router, type Route } from '../router.svelte';
  import Toma from '../art/Toma.svelte';
  const tabs: { route: Route; label: string; key: string; icon: string }[] = [
    { route: 'garden', label: 'Garden', key: 'g', icon: 'M12 21v-7m0 0c-4 0-6-3-6-6 3 0 6 2 6 6zm0 0c0-4 3-6 6-6 0 3-2 6-6 6z' },
    { route: 'catalogue', label: 'Catalogue', key: 'c', icon: 'M5 4h10l4 4v12H5zM9 9h6M9 13h6M9 17h4' },
    { route: 'basket', label: 'Basket', key: 'b', icon: 'M4 10h16l-2 9H6zM8 10l4-6 4 6' },
    { route: 'settings', label: 'Settings', key: 's', icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2' },
  ];

  function onkeydown(e: KeyboardEvent) {
    if (shouldIgnoreShortcut(e)) return;
    const hit = tabs.find((t) => t.key === e.key.toLowerCase());
    if (hit) {
      e.preventDefault();
      go(hit.route);
    }
  }
</script>

<svelte:window {onkeydown} />

<nav aria-label="Main">
  <div class="brand" aria-hidden="true"><Toma size={44} /><span>tomaja</span></div>
  {#each tabs as t}
    <a
      href={t.route === 'garden' ? '#/' : `#/${t.route}`}
      title="{t.label} ({t.key.toUpperCase()})"
      aria-current={router.route === t.route ? 'page' : undefined}
      onclick={(e) => {
        e.preventDefault();
        go(t.route);
      }}
    >
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <path d={t.icon} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      <span>{t.label}</span>
    </a>
  {/each}
</nav>

<style>
  nav {
    position: fixed;
    inset: auto 0 0 0;
    height: calc(var(--tabbar-h) + env(safe-area-inset-bottom));
    padding: 0 var(--space-2) env(safe-area-inset-bottom);
    display: flex;
    background: color-mix(in srgb, var(--white) 94%, transparent);
    backdrop-filter: blur(8px);
    border-top: 2px solid var(--cream-deep);
    z-index: 10;
  }
  .brand {
    display: none;
  }
  a {
    flex: 1;
    display: grid;
    place-items: center;
    align-content: center;
    gap: 2px;
    color: var(--ink-soft);
    text-decoration: none;
    font-size: 0.75rem;
    font-weight: 700;
    min-height: var(--tap);
    position: relative;
  }
  a[aria-current='page'] {
    color: var(--tomato-ink);
  }
  a[aria-current='page'] svg {
    transform: translateY(-2px) scale(1.1);
  }
  a[aria-current='page']::before {
    content: '';
    position: absolute;
    top: 6px;
    width: 44px;
    height: 30px;
    border-radius: var(--radius-full);
    background: var(--tomato-soft);
    opacity: 0.7;
    z-index: -1;
  }
  svg {
    transition: transform 0.2s var(--spring);
  }
  @media (min-width: 720px) {
    nav {
      inset: 0 auto 0 0;
      width: var(--rail-w);
      height: auto;
      flex-direction: column;
      align-items: stretch;
      gap: var(--space-2);
      border-top: none;
      border-right: 2px solid var(--cream-deep);
      padding: var(--space-5) var(--space-2);
    }
    .brand {
      display: grid;
      justify-items: center;
      gap: 2px;
      margin-bottom: var(--space-5);
      font-weight: 800;
      font-size: 0.95rem;
      letter-spacing: 0.02em;
      color: var(--tomato-ink);
    }
    a {
      flex: 0 0 72px;
      border-radius: var(--radius-m);
      transition: background 0.15s ease;
    }
    a[aria-current='page'] {
      background: var(--tomato-soft);
    }
    a[aria-current='page']::before {
      display: none;
    }
  }
  @media (min-width: 720px) and (hover: hover) {
    a:hover:not([aria-current='page']) {
      background: var(--cream-deep);
      color: var(--ink);
    }
  }
</style>
