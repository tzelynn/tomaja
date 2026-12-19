<!-- One line per garden bed: how many seeds are planted, and how grown they are, by stage. -->
<script lang="ts">
  import { stageOf, STAGES, STAGE_LABELS, type Stage } from '../../engine/stage';
  import { app } from '../../store/progress.svelte';

  const COLOURS: Record<Stage, string> = {
    seed: 'transparent',
    sprout: '#bfe0b0',
    seedling: '#8cc78f',
    flowering: '#ffc94d',
    green: '#a9d06a',
    ripe: '#e5493a',
  };

  const beds = $derived.by(() => {
    app.version;
    return app.content.index.units.map((u) => {
      const ids = app.content.index.items.filter((e) => e.unit === u.id);
      const counts = Object.fromEntries(STAGES.map((s) => [s, 0])) as Record<Stage, number>;
      for (const e of ids) counts[stageOf(app.progress.items.get(e.id))]++;
      const tab = u.kind === 'vocab' ? 'words' : u.kind === 'grammar' ? 'grammar' : u.id.startsWith('kata') ? 'kata' : 'hira';
      return { ...u, total: ids.length, planted: ids.length - counts.seed, counts, tab };
    });
  });
</script>

<ul class="beds">
  {#each beds as b (b.id)}
    <li class:empty={b.planted === 0}>
      <a href="#/catalogue?tab={b.tab}">
        <h3>{b.title} <span class="num">{b.planted}/{b.total}</span></h3>
        <span class="bar" role="img" aria-label={STAGES.filter((s) => s !== 'seed' && b.counts[s]).map((s) => `${b.counts[s]} ${STAGE_LABELS[s].toLowerCase()}`).join(', ') || 'Nothing planted yet'}>
          {#each STAGES.slice(1) as s}
            {#if b.counts[s]}<span style:flex-grow={b.counts[s]} style:background={COLOURS[s]}></span>{/if}
          {/each}
          {#if b.counts.seed}<span class="rest" style:flex-grow={b.counts.seed}></span>{/if}
        </span>
      </a>
    </li>
  {/each}
</ul>

<style>
  .beds {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: var(--space-1);
  }
  a {
    display: grid;
    gap: 6px;
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-s);
    color: inherit;
    text-decoration: none;
    transition: background 0.15s ease;
  }
  @media (hover: hover) {
    a:hover {
      background: var(--cream-deep);
    }
  }
  .empty h3 {
    color: var(--ink-soft);
    font-weight: 700;
  }
  h3 {
    display: flex;
    justify-content: space-between;
    font-size: var(--text-s);
    font-weight: 800;
  }
  .num {
    color: var(--ink-soft);
    font-variant-numeric: tabular-nums;
  }
  .bar {
    display: flex;
    height: 8px;
    border-radius: var(--radius-full);
    overflow: hidden;
    background: var(--cream-deep);
  }
  .bar span {
    flex-basis: 0;
  }
  .rest {
    background: transparent;
  }
</style>
