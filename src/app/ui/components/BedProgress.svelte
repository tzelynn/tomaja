<!--
  One line per garden bed: how many seeds are planted, and how grown they are, by stage. After a
  session the bars grow from where the learner last saw them (LastShown).
-->
<script lang="ts">
  import { stageOf, STAGES, STAGE_LABELS, type Stage } from '../../engine/stage';
  import { app } from '../../store/progress.svelte';
  import { LastShown } from '../last-shown.svelte';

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

  const shown = new LastShown('beds', () => new Map(beds.map((b) => [b.id, b.counts])));
  /** Bar widths as a share of the bed, from the counts last shown (numbers and labels are always current). */
  function widths(b: (typeof beds)[number]): Record<Stage, number> {
    const counts = shown.value.get(b.id) ?? b.counts;
    return Object.fromEntries(STAGES.map((s) => [s, b.total ? (counts[s] / b.total) * 100 : 0])) as Record<Stage, number>;
  }
</script>

<ul class="beds" {@attach shown.reveal}>
  {#each beds as b (b.id)}
    {@const w = widths(b)}
    <li class:empty={b.planted === 0}>
      <a href="#/catalogue?tab={b.tab}">
        <h3>{b.title} <span class="num">{b.planted}/{b.total}</span></h3>
        <span class="bar" role="img" aria-label={STAGES.filter((s) => s !== 'seed' && b.counts[s]).map((s) => `${b.counts[s]} ${STAGE_LABELS[s].toLowerCase()}`).join(', ') || 'Nothing planted yet'}>
          {#each STAGES.slice(1) as s}
            <span style:width="{w[s]}%" style:background={COLOURS[s]}></span>
          {/each}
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
    flex: none;
    transition: width 0.8s ease-out;
  }
</style>
