<!-- Seed catalogue: kana tables, words and grammar, each with its own plant, coloured by stage (spec §7.4). -->
<script lang="ts">
  import type { Item, ItemId, Kana, Script, Vocab } from '../../../shared/content-types';
  import { isWilting, stageOf, STAGES, STAGE_LABELS, type Stage } from '../../engine/stage';
  import { app } from '../../store/progress.svelte';
  import Plant from '../art/Plant.svelte';
  import ItemDetail from '../components/ItemDetail.svelte';
  import Sheet from '../components/Sheet.svelte';
  import { shouldIgnoreShortcut } from '../keyboard';

  type Tab = 'hira' | 'kata' | 'words' | 'grammar';
  const TABS: [Tab, string][] = [
    ['hira', 'ひらがな'],
    ['kata', 'カタカナ'],
    ['words', 'Words'],
    ['grammar', 'Grammar'],
  ];
  // A bed on the garden screen links straight to its tab: #/catalogue?tab=words.
  const asked = new URLSearchParams(location.hash.split('?')[1] ?? '').get('tab');
  let tab = $state<Tab>(TABS.some(([k]) => k === asked) ? (asked as Tab) : 'hira');
  let selected = $state<ItemId | null>(null);
  let open = $state(false);
  let tablistEl = $state<HTMLDivElement>();

  $effect(() => {
    void app.loadAllUnits();
  });

  const COLS = ['a', 'i', 'u', 'e', 'o'];

  function kanaTables(script: Script) {
    const rows: (Kana | null)[][] = [];
    const combos: Kana[] = [];
    // Each character packet is one gojūon row; place each kana under its vowel.
    for (const pk of app.content.kanaPackets) {
      const kana = pk.items.map((id) => app.content.items.get(id)).filter((k): k is Kana => k?.kind === 'kana' && k.script === script);
      if (!kana.length) continue;
      if (kana.some((k) => [...k.char].length > 1)) {
        combos.push(...kana);
        continue;
      }
      const row: (Kana | null)[] = [null, null, null, null, null];
      for (const k of kana) {
        let at = COLS.indexOf(k.romaji.slice(-1));
        if (at < 0) at = 2; // ん sits in the middle of its row
        if (row[at]) at = row.findIndex((x) => !x);
        row[at] = k;
      }
      rows.push(row);
    }
    const comboRows: (Kana | null)[][] = [];
    for (let i = 0; i < combos.length; i += 3) comboRows.push(combos.slice(i, i + 3));
    const rules = [...app.content.items.values()].filter((i) => i.kind === 'rule' && i.script === script);
    return { rows, comboRows, rules };
  }

  const tables = $derived((app.contentVersion, tab === 'hira' || tab === 'kata' ? kanaTables(tab) : null));
  const words = $derived((app.contentVersion, [...app.content.items.values()].filter((i): i is Vocab => i.kind === 'vocab')));

  /** Words in their categories (content order), plus "Other" for any word without a known one. */
  const groups = $derived.by(() => {
    const cats = app.content.index.vocabCategories ?? [];
    const known = new Set(cats.map((c) => c.id));
    const out = cats.map((c) => ({ id: c.id, title: c.title, words: words.filter((w) => w.category === c.id) }));
    const other = words.filter((w) => !known.has(w.category));
    if (other.length) out.push({ id: 'other', title: cats.length ? 'Other' : 'Words', words: other });
    return out.filter((g) => g.words.length);
  });
  let category = $state<string>('all');
  const shownGroups = $derived(category === 'all' ? groups : groups.filter((g) => g.id === category));
  const grammar = $derived((app.contentVersion, [...app.content.items.values()].filter((i) => i.kind === 'grammar')));

  function stage(id: ItemId): Stage {
    app.version;
    return stageOf(app.progress.items.get(id));
  }
  function wilt(id: ItemId) {
    app.version;
    return isWilting(app.progress.items.get(id));
  }
  function show(item: Item) {
    selected = item.id;
    open = true;
  }

  function onkeydown(e: KeyboardEvent) {
    if (open || shouldIgnoreShortcut(e)) return;
    if (e.key >= '1' && e.key <= '4') {
      e.preventDefault();
      tab = TABS[Number(e.key) - 1][0];
    }
  }

  function onTabKeydown(e: KeyboardEvent) {
    const idx = TABS.findIndex(([k]) => k === tab);
    let next = idx;
    if (e.key === 'ArrowRight') next = (idx + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') next = (idx - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = TABS.length - 1;
    else return;
    e.preventDefault();
    tab = TABS[next][0];
    tablistEl?.querySelectorAll<HTMLButtonElement>('button[role="tab"]')[next]?.focus();
  }

  function onGridKeydown(e: KeyboardEvent) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    const cell = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('button.cell');
    const rowEl = cell?.closest('.row');
    const tableEl = rowEl?.closest('.table');
    if (!cell || !rowEl || !tableEl) return;
    const rows = [...tableEl.querySelectorAll<HTMLElement>('.row')];
    const r = rows.indexOf(rowEl as HTMLElement);
    const cells = [...rowEl.children] as HTMLElement[];
    const c = cells.indexOf(cell);
    const dr = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    const dc = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    for (let nr = r + dr, nc = c + dc; nr >= 0 && nr < rows.length && nc >= 0 && nc < 5; nr += dr, nc += dc) {
      const target = rows[nr].children[nc];
      if (target instanceof HTMLButtonElement) {
        e.preventDefault();
        target.focus();
        return;
      }
    }
  }
</script>

<svelte:window {onkeydown} />

<div class="catalogue">
  <h1>Seed catalogue</h1>
  <div class="tabs" bind:this={tablistEl} role="tablist" aria-label="Catalogue sections">
    {#each TABS as [key, label]}
      <button role="tab" aria-selected={tab === key} lang={key === 'hira' || key === 'kata' ? 'ja' : 'en'} onclick={() => (tab = key)} onkeydown={onTabKeydown}>{label}</button>
    {/each}
  </div>

  <ul class="legend" aria-label="Stage colours">
    {#each STAGES as s}<li><span class="dot st-{s}"><Plant stage={s} size={20} /></span>{STAGE_LABELS[s]}</li>{/each}
  </ul>

  {#if !app.allContentLoaded}
    <p class="muted">Opening the catalogue…</p>
  {:else if tables}
    <div class="kana-layout">
    <section class="main-table">
    <div class="table" role="grid" aria-label="Characters">
      {#each tables.rows as row}
        <div class="row" role="row">
          {#each row as k}
            {#if k}
              <button class="cell st-{stage(k.id)}" class:wilt={wilt(k.id)} role="gridcell" onclick={() => show(k)} onkeydown={onGridKeydown} aria-label="{k.char} {k.romaji}, {STAGE_LABELS[stage(k.id)]}">
                {#if stage(k.id) !== 'seed'}<span class="sprig"><Plant stage={stage(k.id)} wilting={wilt(k.id)} size={22} /></span>{/if}
                <span lang="ja" class="c">{k.char}</span><span class="r">{k.romaji}</span>
              </button>
            {:else}
              <span class="cell blank" role="gridcell"></span>
            {/if}
          {/each}
        </div>
      {/each}
    </div>
    </section>
    <section class="side-tables">
    <h2>Combinations</h2>
    <div class="combos">
      {#each tables.comboRows.flat() as k}
        {#if k}
          <button class="cell st-{stage(k.id)}" class:wilt={wilt(k.id)} onclick={() => show(k)} aria-label="{k.char} {k.romaji}, {STAGE_LABELS[stage(k.id)]}">
            {#if stage(k.id) !== 'seed'}<span class="sprig"><Plant stage={stage(k.id)} wilting={wilt(k.id)} size={22} /></span>{/if}
            <span lang="ja" class="c">{k.char}</span><span class="r">{k.romaji}</span>
          </button>
        {/if}
      {/each}
    </div>
    {#if tables.rules.length}
      <h2>Rules</h2>
      <div class="combos">
        {#each tables.rules as r}
          {#if r.kind === 'rule'}
            <button class="cell wide st-{stage(r.id)}" onclick={() => show(r)}>
              {#if stage(r.id) !== 'seed'}<span class="sprig"><Plant stage={stage(r.id)} size={22} /></span>{/if}
              <span lang="ja" class="c">{r.char}</span><span class="r">{r.title}</span>
            </button>
          {/if}
        {/each}
      </div>
    {/if}
    </section>
    </div>
  {:else if tab === 'words'}
    {#if groups.length > 1}
      <label class="pick">
        <span>Show</span>
        <select bind:value={category}>
          <option value="all">All groups</option>
          {#each groups as g}<option value={g.id}>{g.title} ({g.words.length})</option>{/each}
        </select>
      </label>
    {/if}
    {#each shownGroups as g (g.id)}
      <section class="group" aria-labelledby="group-{g.id}">
        <h2 id="group-{g.id}">
          {g.title}
          <span class="count">{g.words.filter((w) => stage(w.id) !== 'seed').length}/{g.words.length}</span>
        </h2>
        <ul class="list cols">
          {#each g.words as w}
            <li>
              <button class="line st-{stage(w.id)}" class:wilt={wilt(w.id)} onclick={() => show(w)}>
                <span class="pl"><Plant stage={stage(w.id)} wilting={wilt(w.id)} size={34} /></span>
                <span lang="ja" class="jp">{w.jp}</span>
                <span class="meaning">{stage(w.id) === 'seed' ? '' : w.meaning}</span>
              </button>
            </li>
          {/each}
        </ul>
      </section>
    {/each}
  {:else}
    <ul class="list cols">
      {#each grammar as g}
        {#if g.kind === 'grammar'}
          <li>
            <button class="line st-{stage(g.id)}" class:wilt={wilt(g.id)} onclick={() => show(g)}>
              <span class="pl"><Plant stage={stage(g.id)} wilting={wilt(g.id)} size={34} /></span>
              <span lang="ja" class="jp">{g.title}</span>
            </button>
          </li>
        {/if}
      {/each}
    </ul>
  {/if}
</div>

<Sheet bind:open title="Seed details">
  {#if selected}<ItemDetail id={selected} />{/if}
</Sheet>

<style>
  .catalogue {
    display: grid;
    gap: var(--space-4);
  }
  .tabs {
    max-width: 560px;
  }
  .kana-layout {
    display: grid;
    gap: var(--space-4);
  }
  .main-table,
  .side-tables {
    display: grid;
    gap: var(--space-3);
    align-content: start;
  }
  @media (min-width: 1040px) {
    .kana-layout {
      grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
      gap: var(--space-6);
      align-items: start;
    }
    .side-tables {
      position: sticky;
      top: var(--space-5);
    }
  }
  .sprig {
    position: absolute;
    top: 2px;
    right: 3px;
    opacity: 0.95;
  }
  .pl {
    flex: none;
    margin: -6px 0 -4px -6px;
  }
  .cols {
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  }
  h1 {
    font-size: var(--text-xl);
  }
  h2 {
    font-size: var(--text-m);
  }
  .tabs {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    background: var(--white);
    border-radius: var(--radius-full);
    padding: 4px;
    box-shadow: var(--shadow);
  }
  .tabs button {
    min-height: 44px;
    border: none;
    border-radius: var(--radius-full);
    background: none;
    font-weight: 700;
    font-size: var(--text-s);
  }
  .tabs button[aria-selected='true'] {
    background: var(--tomato-strong);
    color: var(--on-accent);
  }
  .legend {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-3);
    font-size: 0.75rem;
    color: var(--ink-soft);
  }
  .legend li {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .dot {
    width: 24px;
    height: 24px;
    border-radius: 8px;
    display: grid;
    place-items: center;
  }
  .table {
    display: grid;
    gap: 6px;
  }
  .row {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 6px;
  }
  .combos {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 6px;
  }
  .cell {
    position: relative;
    min-height: clamp(60px, 7vw, 76px);
    border-radius: var(--radius-s);
    border: 2px solid transparent;
    display: grid;
    place-items: center;
    align-content: center;
    padding: 4px 2px;
    line-height: 1.1;
  }
  .cell.blank {
    background: none;
  }
  .cell.wilt {
    border-color: #7ec8e3;
    border-style: dashed;
  }
  .c {
    font-size: clamp(1.5rem, 2.2vw, 1.9rem);
    font-weight: 700;
  }
  .r {
    font-size: 0.72rem;
    font-weight: 700;
  }
  .pick {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    font-weight: 700;
    font-size: var(--text-s);
    color: var(--ink-soft);
  }
  .pick select {
    flex: 1;
    min-width: 0;
    min-height: 44px;
    padding: 0 var(--space-3);
    border-radius: var(--radius-full);
    border: 2px solid var(--cream-deep);
    background: var(--white);
    color: var(--ink);
    font: inherit;
    font-weight: 700;
  }
  .group {
    display: grid;
    gap: var(--space-2);
  }
  .group h2 {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }
  .count {
    font-size: var(--text-s);
    color: var(--ink-soft);
    font-weight: 700;
  }
  .line.wilt {
    border: 2px dashed #7ec8e3;
  }
  .list {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    gap: 6px;
  }
  .line {
    width: 100%;
    min-height: var(--tap);
    border: none;
    border-radius: var(--radius-s);
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: 0 var(--space-4) 0 var(--space-3);
    text-align: left;
  }
  .line .meaning {
    margin-left: auto;
    text-align: right;
  }
  .jp {
    font-weight: 700;
    font-size: var(--text-l);
  }
  .meaning {
    font-size: var(--text-s);
    font-weight: 600;
  }
  /* stage colours (tokens.css): all keep AA contrast for the ink text */
  .st-seed {
    background: var(--st-seed);
    color: var(--ink-soft);
  }
  .st-sprout {
    background: var(--st-sprout);
  }
  .st-seedling {
    background: var(--st-seedling);
  }
  .st-flowering {
    background: var(--st-flowering);
  }
  .st-green {
    background: var(--st-green);
  }
  .st-ripe {
    background: var(--st-ripe);
  }
</style>
