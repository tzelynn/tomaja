<!--
  Garden (home, spec §7.1): Toma with one primary button, the week's sunny days, and the tomato
  patch: one potted plant per variety, growing towards its harvest. Per-item plants live in the
  catalogue; here each bed is a single progress line.
-->
<script lang="ts">
  import { nextAction } from '../../engine/queue';
  import { growthStage, totalTomatoes, varietyGrowth, type VarietyGrowth } from '../../engine/rewards';
  import { app } from '../../store/progress.svelte';
  import Toma from '../art/Toma.svelte';
  import VarietyPlant from '../art/VarietyPlant.svelte';
  import BedProgress from '../components/BedProgress.svelte';
  import Button from '../components/Button.svelte';
  import Celebration from '../components/Celebration.svelte';
  import ProgressBar from '../components/ProgressBar.svelte';
  import Sheet from '../components/Sheet.svelte';
  import TomatoPatch from '../components/TomatoPatch.svelte';
  import WeekStrip from '../components/WeekStrip.svelte';
  import { markSeen, seen, varietyHint, varietyRemaining } from '../varieties.svelte';
  import { LastShown } from '../last-shown.svelte';
  import { handleVerticalArrowNav, isInteractiveTarget, shouldIgnoreShortcut } from '../keyboard';
  import { go } from '../router.svelte';

  let now = $state(new Date());
  let selected = $state<VarietyGrowth | null>(null);
  let sheetOpen = $state(false);
  let ctaEl = $state<HTMLDivElement>();

  // Refresh "now" when the tab comes back so due counts are current.
  $effect(() => {
    const onVis = () => document.visibilityState === 'visible' && (now = new Date());
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  });

  const action = $derived((app.version, nextAction(app.content, app.progress, app.sched, now)));
  const tomatoes = $derived((app.version, totalTomatoes(app.progress)));
  const days = $derived.by(() => {
    app.version;
    return new Set(app.progress.days);
  });
  const firstRun = $derived((app.version, app.progress.items.size === 0));
  const canPlant = $derived(action.kind === 'plant' || (action.kind === 'water' && !!action.canPlant));
  const canWater = $derived(action.kind === 'water' || action.canWater);

  function primaryAction() {
    if (action.kind === 'water') go('water');
    else if (action.kind === 'plant') go('plant');
    else if (action.canWater) go('water');
  }

  function onkeydown(e: KeyboardEvent) {
    if (sheetOpen || celebrating.length || shouldIgnoreShortcut(e)) return;
    if (ctaEl?.contains(document.activeElement) && handleVerticalArrowNav(e, ctaEl)) return;
    const key = e.key.toLowerCase();
    if (key === 'p' && canPlant) {
      e.preventDefault();
      go('plant');
    } else if (key === 'w' && canWater) {
      e.preventDefault();
      go('water');
    } else if ((e.key === 'Enter' || e.key === ' ') && !isInteractiveTarget(e.target) && (canPlant || canWater)) {
      e.preventDefault();
      primaryAction();
    }
  }

  const growth = $derived((app.version, varietyGrowth(app.content, app.progress)));
  const earnedCount = $derived(growth.filter((g) => g.earned).length);
  /** The next-harvest bar grows from where it was when the learner last saw it. */
  const shownGrowth = new LastShown('variety-growth', () => new Map(growth.map((g) => [g.variety.id, g.progress])));
  /** The unearned variety closest to harvest: the next thing to aim for. */
  const next = $derived(growth.filter((g) => !g.earned).reduce<VarietyGrowth | null>((a, g) => (!a || g.progress > a.progress ? g : a), null));

  // Earned but never shown on this device: celebrate once, then mark them "New!" in the patch until
  // the learner leaves the garden.
  const unseen = $derived(growth.filter((g) => g.earned && !seen.ids.has(g.variety.id)).map((g) => g.variety));
  let celebrating = $state<typeof unseen>([]);
  let fresh = $state(new Set<string>());
  $effect(() => {
    if (unseen.length && !celebrating.length) {
      celebrating = unseen;
      fresh = new Set([...fresh, ...unseen.map((v) => v.id)]);
      markSeen(unseen.map((v) => v.id));
    }
  });

  const greeting = $derived.by(() => {
    const h = now.getHours();
    if (h < 5 || h >= 18) return { jp: 'こんばんは', en: 'Good evening' };
    if (h < 11) return { jp: 'おはよう', en: 'Good morning' };
    return { jp: 'こんにちは', en: 'Good afternoon' };
  });

  const line = $derived.by(() => {
    if (firstRun) return 'Hello! I’m Toma. Shall we plant your first seeds?';
    if (action.kind === 'water') return action.due === 1 ? 'One plant looks thirsty.' : `${action.due} plants look thirsty.`;
    if (action.kind === 'plant') return 'New seeds are ready to plant.';
    return 'Every seed is planted. Keep watering and watch them ripen.';
  });

  function open(g: VarietyGrowth) {
    selected = g;
    sheetOpen = true;
  }
</script>

<svelte:window {onkeydown} />

<div class="garden">
  <header class="top">
    <div class="hello">
      <p class="jp" lang="ja">{greeting.jp}</p>
      <h1>{greeting.en}<span class="sr-only">: your garden</span></h1>
    </div>
    <ul class="stats">
      <li class="stat tomatoes" aria-label="{tomatoes} tomatoes">
        <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
          <circle cx="12" cy="14" r="8" fill="#e5493a" />
          <circle cx="9" cy="11.5" r="1.6" fill="#fff" opacity="0.5" />
          <path d="M12 6 l-4 -1.5 l2.5 2.5 l-4 .8 l4.5 .4 l-1.5 2.5 l2.5 -2 l2.5 2 l-1.5 -2.5 l4.5 -.4 l-4 -.8 l2.5 -2.5z" fill="#4c9a5b" />
        </svg>
        <strong>{tomatoes}</strong>
      </li>
      <li class="stat" aria-label="{app.progress.days.size} sunny days">
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <circle cx="12" cy="12" r="5.5" fill="#ffc94d" />
          {#each [0, 45, 90, 135, 180, 225, 270, 315] as r}<rect x="11" y="1" width="2" height="4" rx="1" fill="#ffc94d" transform="rotate({r} 12 12)" />{/each}
        </svg>
        <strong>{app.progress.days.size}</strong>
      </li>
    </ul>
  </header>

  <section class="hero card" aria-live="polite">
    <div class="toma-row">
      <div class="toma" class:bob={action.kind !== 'rest'}><Toma mood={action.kind === 'rest' ? 'sleepy' : firstRun ? 'happy' : 'idle'} size={firstRun ? 112 : 92} /></div>
      <p class="bubble">{line}</p>
    </div>
    <div class="cta" bind:this={ctaEl}>
      {#if action.kind === 'water'}
        <Button wide variant="leaf" shortcut="W" onclick={() => go('water')}>Water {action.due} plant{action.due === 1 ? '' : 's'}</Button>
        {#if action.canPlant}
          <Button wide variant="quiet" shortcut="P" onclick={() => go('plant')}>Plant new seeds</Button>
        {/if}
      {:else if action.kind === 'plant'}
        <Button wide shortcut="P" onclick={() => go('plant')}>{firstRun ? 'Plant your first seeds' : 'Plant new seeds'}</Button>
        {#if action.canWater}
          <Button wide variant="quiet" shortcut="W" onclick={() => go('water')}>Water your garden</Button>
        {/if}
      {:else if action.canWater}
        <Button wide variant="leaf" shortcut="W" onclick={() => go('water')}>Water your garden</Button>
      {/if}
    </div>
    <WeekStrip {days} {now} />
  </section>

  <section class="patch-card card" aria-labelledby="patch-h">
    <div class="patch-head">
      <h2 id="patch-h">Tomato patch</h2>
      <a class="count" href="#/basket">{earnedCount}/{growth.length} varieties</a>
    </div>
    {#if next}
      <button class="next" onclick={() => open(next!)}>
        <span class="next-art"><VarietyPlant id={next.variety.id} colour={next.variety.colour} stage={growthStage(next.progress)} size={44} /></span>
        <span class="next-text">
          <span class="next-kicker">{next.progress > 0 ? 'Ripening next' : 'Your next harvest'}</span>
          <strong>{varietyHint(next.variety.condition)}</strong>
          <span class="next-bar" {@attach shownGrowth.reveal}><ProgressBar value={shownGrowth.value.get(next.variety.id) ?? next.progress} label="Next harvest" /></span>
          <span class="muted small">{varietyRemaining(next)}</span>
        </span>
      </button>
    {/if}
    <div class="ground">
      <TomatoPatch {growth} {fresh} onselect={open} />
    </div>
  </section>

  <section class="beds-card card" aria-labelledby="beds-h">
    <div class="patch-head">
      <h2 id="beds-h">Garden beds</h2>
      <a class="count" href="#/catalogue">All seeds</a>
    </div>
    <BedProgress />
  </section>
</div>

<Sheet bind:open={sheetOpen} title="Variety details">
  {#if selected}
    {@const v = selected.variety}
    <div class="variety">
      <VarietyPlant id={v.id} colour={v.colour} stage={growthStage(selected.progress)} size={120} />
      <h2>{selected.earned ? v.name : 'A mystery variety'}</h2>
      {#if selected.earned}
        <p class="muted">{v.trivia}</p>
      {:else}
        <p><strong>{varietyHint(v.condition)}</strong> to harvest it.</p>
        <div class="sheet-bar"><ProgressBar value={selected.progress} label="Growth" /></div>
        <p class="muted">{selected.have} of {selected.need} · {varietyRemaining(selected)}</p>
      {/if}
    </div>
  {/if}
</Sheet>

{#if celebrating.length}
  <Celebration varieties={celebrating} ondone={() => (celebrating = [])} />
{/if}

<style>
  .garden {
    display: grid;
    gap: var(--space-4);
    grid-template-areas: 'top' 'hero' 'patch' 'beds';
  }
  @media (min-width: 960px) {
    .garden {
      grid-template-columns: minmax(300px, 360px) 1fr;
      grid-template-areas: 'top top' 'hero patch' 'beds patch';
      grid-template-rows: auto auto 1fr;
      gap: var(--space-5);
      align-items: start;
    }
  }
  .card {
    background: var(--white);
    border-radius: 24px;
    box-shadow: var(--shadow);
    padding: var(--space-4);
  }
  .top {
    grid-area: top;
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: var(--space-3);
  }
  .hello .jp {
    font-size: var(--text-s);
    font-weight: 700;
    color: var(--tomato-ink);
  }
  .hello h1 {
    font-size: var(--text-xl);
  }
  .stats {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    gap: var(--space-2);
  }
  .stat {
    display: flex;
    align-items: center;
    gap: 6px;
    background: var(--white);
    padding: 6px var(--space-3) 6px var(--space-2);
    border-radius: var(--radius-full);
    box-shadow: var(--shadow);
    font-size: var(--text-l);
    font-variant-numeric: tabular-nums;
  }
  .stat.tomatoes strong {
    color: var(--tomato-ink);
  }
  .hero {
    grid-area: hero;
    display: grid;
    gap: var(--space-4);
  }
  .toma-row {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }
  .toma {
    flex: none;
  }
  .bob {
    animation: bob 3.2s ease-in-out infinite;
  }
  .bubble {
    position: relative;
    background: var(--cream);
    border-radius: var(--radius-m);
    padding: var(--space-3) var(--space-4);
    font-weight: 700;
  }
  .bubble::before {
    content: '';
    position: absolute;
    left: -8px;
    top: 50%;
    margin-top: -8px;
    border: 8px solid transparent;
    border-left: 0;
    border-right-color: var(--cream);
  }
  .cta {
    display: grid;
    gap: var(--space-3);
  }
  .patch-card {
    grid-area: patch;
    display: grid;
    gap: var(--space-4);
    background: linear-gradient(180deg, var(--white) 0%, color-mix(in srgb, var(--white), var(--sun-soft) 45%) 100%);
  }
  .beds-card {
    grid-area: beds;
    display: grid;
    gap: var(--space-2);
  }
  .patch-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }
  .patch-head h2 {
    font-size: var(--text-l);
  }
  .count {
    font-size: var(--text-s);
    font-weight: 800;
    color: var(--tomato-ink);
    text-decoration: none;
  }
  .count::after {
    content: ' →';
  }
  @media (hover: hover) {
    .count:hover {
      text-decoration: underline 2px;
      text-underline-offset: 3px;
    }
  }
  .next {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    text-align: left;
    border: 2px dashed var(--sun-line);
    background: var(--sun-soft);
    border-radius: var(--radius-m);
    padding: var(--space-3) var(--space-4) var(--space-3) var(--space-3);
    width: 100%;
  }
  .next-art {
    flex: none;
  }
  .next-text {
    flex: 1;
    min-width: 0;
    display: grid;
    gap: 4px;
  }
  .next-kicker {
    font-size: 0.72rem;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--sun-ink);
  }
  .next-bar {
    display: flex;
  }
  .small {
    font-size: var(--text-s);
    font-weight: 700;
  }
  .ground {
    overflow: hidden;
    padding-bottom: var(--space-1);
  }
  .variety {
    display: grid;
    justify-items: center;
    text-align: center;
    gap: var(--space-2);
    padding-bottom: var(--space-3);
  }
  .variety h2 {
    font-size: var(--text-xl);
  }
  .sheet-bar {
    width: min(280px, 100%);
    display: flex;
  }
  @keyframes bob {
    50% {
      transform: translateY(-4px);
    }
  }
  @media (max-width: 380px) {
    .stat {
      font-size: var(--text-m);
    }
  }
</style>
