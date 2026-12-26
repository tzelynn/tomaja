<!-- Watering (a review session): question → answer → reveal with audio → next (spec §7.3). -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { readingOf, type ItemId } from '../../../shared/content-types';
  import { canListen, prefetch } from '../../audio/play';
  import { playComplete } from '../../audio/sfx';
  import { makeQuestion, type Question } from '../../engine/exercises';
  import { rate, type AnswerResult } from '../../engine/grading';
  import { dueItems, practiceSession, Review, reviewSession } from '../../engine/queue';
  import { applyAnswer, totalTomatoes } from '../../engine/rewards';
  import { stageOf, STAGE_LABELS, type Stage } from '../../engine/stage';
  import { nextPacket } from '../../engine/unlocks';
  import { app } from '../../store/progress.svelte';
  import type { Mood } from '../art/Toma.svelte';
  import Plant from '../art/Plant.svelte';
  import Toma from '../art/Toma.svelte';
  import Button from '../components/Button.svelte';
  import QuestionView from '../components/QuestionView.svelte';
  import SessionShell from '../components/SessionShell.svelte';
  import { focusFirstButton, handleVerticalArrowNav, isInteractiveTarget, shouldIgnoreShortcut } from '../keyboard';
  import { go } from '../router.svelte';

  const rng = Math.random;
  let review = $state.raw<Review | null>(null);
  let question = $state.raw<Question | null>(null);
  let tick = $state(0);
  let mood = $state<Mood>('idle');
  let streak = $state(0);
  let earned = $state(0);
  let grew = $state<{ id: ItemId; stage: Stage }[]>([]);
  let ripened = $state(0);
  let correctCount = $state(0);
  let finished = $state(false);
  let empty = $state(false);
  let practice = $state(false);
  let actionsEl = $state<HTMLDivElement>();

  async function start() {
    review = null;
    question = null;
    finished = false;
    empty = false;
    practice = false;
    earned = 0;
    grew = [];
    ripened = 0;
    correctCount = 0;
    streak = 0;
    mood = 'idle';
    await app.loadAllUnits();
    let ids = reviewSession(app.content, app.progress, app.sched, new Date(), rng).filter((id) => app.item(id));
    if (!ids.length) {
      ids = practiceSession(app.content, app.progress, rng).filter((id) => app.item(id));
      practice = true;
    }
    if (!ids.length) {
      empty = true;
      return;
    }
    prefetch(ids.map((id) => readingOf(app.item(id)!)));
    review = new Review(ids);
    makeCurrent();
  }

  function makeCurrent() {
    const cur = review?.current;
    question = cur ? makeQuestion(app.content, app.progress, cur.id, { rng, canListen }) : null;
    tick++;
  }

  async function oncontinue(r: AnswerResult) {
    const cur = review!.current!;
    const scheduled = review!.answer(r.correct);
    streak = r.correct ? streak + 1 : 0;
    mood = 'idle';
    if (scheduled) {
      if (r.correct) correctCount++;
      if (!practice) {
        // Each answer is saved straight away, so leaving early keeps what was answered.
        const out = applyAnswer(app.sched, app.progress.items.get(cur.id), cur.id, rate(r), new Date());
        await app.commit([out.state]);
        earned += out.tomatoesEarned;
        if (out.grew) grew = [...grew, { id: cur.id, stage: stageOf(out.state) }];
        if (out.ripenedNow) ripened++;
      }
    }
    if (review!.done) {
      finished = true;
      mood = 'happy';
      playComplete();
    } else makeCurrent();
  }

  $effect(() => {
    untrack(() => void start());
  });

  const reviewProgress = $derived.by(() => {
    tick;
    return review?.progress ?? 0;
  });
  const remainingDue = $derived((app.version, dueItems(app.progress, app.sched, new Date(), (id) => app.content.entries.has(id)).length));
  const canPlant = $derived((app.version, !!nextPacket(app.content, app.progress)));

  $effect(() => {
    if ((finished || empty) && actionsEl) focusFirstButton(actionsEl);
  });

  function onkeydown(e: KeyboardEvent) {
    if ((!finished && !empty) || shouldIgnoreShortcut(e)) return;
    if (handleVerticalArrowNav(e, actionsEl)) return;
    const key = e.key.toLowerCase();
    if (key === 'w' && finished) {
      e.preventDefault();
      void start();
    } else if (key === 'p' && canPlant) {
      e.preventDefault();
      go('plant');
    } else if (key === 'g') {
      e.preventDefault();
      go('garden');
    } else if ((e.key === 'Enter' || e.key === ' ') && !isInteractiveTarget(e.target)) {
      e.preventDefault();
      actionsEl?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.click();
    }
  }
  const label = (id: ItemId) => {
    const it = app.item(id);
    if (!it) return id;
    return it.kind === 'kana' || it.kind === 'rule' ? it.char : it.kind === 'vocab' ? it.jp : it.title;
  };
</script>

<svelte:window {onkeydown} />

<SessionShell progress={finished ? 1 : reviewProgress} {mood} label="Watering progress" streak={finished ? 0 : streak} step={finished ? -1 : tick}>
  {#if empty}
    <div class="center">
      <Toma mood="idle" size={120} />
      <p>No plants in your garden yet. Plant your first seeds to get started!</p>
      <div class="actions" bind:this={actionsEl}>
        {#if canPlant}
          <Button wide shortcut="P" onclick={() => go('plant')}>Plant your first seeds</Button>
        {/if}
        <Button wide variant={canPlant ? 'quiet' : 'primary'} shortcut="G" onclick={() => go('garden')}>Back to the garden</Button>
      </div>
    </div>
  {:else if finished}
    <div class="summary">
      <div class="hero-win">
        <Toma mood="happy" size={88} />
        <h1>All watered!</h1>
        <p class="muted">{correctCount} of {review?.items.length} remembered</p>
      </div>
      {#if practice}
        <p class="muted">Extra practice keeps your memory fresh. Come back when plants look thirsty to help them grow and earn tomatoes.</p>
      {:else}
        <p class="tomatoes"><span class="num">+{earned}</span> tomatoes · {totalTomatoes(app.progress)} in total</p>
        {#if ripened}<p class="ripe">{ripened} plant{ripened > 1 ? 's' : ''} ripened! +5 each</p>{/if}
        {#if grew.length}
          <h2>Plants that grew</h2>
          <ul class="grew">
            {#each grew as g, i}
              <li style:animation-delay="{i * 0.06}s">
                <Plant stage={g.stage} size={48} label={STAGE_LABELS[g.stage]} />
                <span lang="ja">{label(g.id)}</span>
              </li>
            {/each}
          </ul>
        {:else}
          <p class="muted">Roots are getting stronger. Growth shows over the next days.</p>
        {/if}
      {/if}
      <div class="dock" bind:this={actionsEl}>
        {#if remainingDue > 0}
          <Button wide variant="leaf" shortcut="W" onclick={() => start()}>Water {remainingDue} more plant{remainingDue === 1 ? '' : 's'}</Button>
          {#if canPlant}
            <Button wide variant="quiet" shortcut="P" onclick={() => go('plant')}>Plant new seeds</Button>
          {/if}
          <Button wide variant="quiet" shortcut="G" onclick={() => go('garden')}>Back to the garden</Button>
        {:else if canPlant}
          <Button wide shortcut="P" onclick={() => go('plant')}>Plant new seeds</Button>
          <Button wide variant="quiet" shortcut="W" onclick={() => start()}>Water again</Button>
          <Button wide variant="quiet" shortcut="G" onclick={() => go('garden')}>Back to the garden</Button>
        {:else}
          <Button wide variant="leaf" shortcut="W" onclick={() => start()}>Water again</Button>
          <Button wide variant="quiet" shortcut="G" onclick={() => go('garden')}>Back to the garden</Button>
        {/if}
      </div>
    </div>
  {:else if question}
    {#key tick}
      <div class="step">
        {#if review?.current?.retry}
          <p class="practice">One more try — just for practice</p>
        {:else if practice}
          <p class="practice">Extra watering — just for practice</p>
        {/if}
        <QuestionView {question} {streak} onanswer={(c) => (mood = c ? 'happy' : 'oops')} {oncontinue} />
      </div>
    {/key}
  {:else}
    <p class="center muted">Filling the watering can…</p>
  {/if}
</SessionShell>

<style>
  .step {
    flex: 1;
    display: flex;
    flex-direction: column;
    animation: stepIn 0.24s cubic-bezier(0.22, 1, 0.36, 1);
  }
  .center {
    display: grid;
    gap: var(--space-4);
    justify-items: center;
    text-align: center;
    padding-top: var(--space-7);
    padding-bottom: var(--dock-pad);
  }
  .summary {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    text-align: center;
    animation: stepIn 0.32s var(--spring);
  }
  .hero-win {
    display: grid;
    justify-items: center;
    gap: var(--space-2);
  }
  h1 {
    font-size: var(--text-xl);
  }
  h2 {
    font-size: var(--text-m);
    margin-top: var(--space-2);
  }
  .tomatoes {
    font-weight: 800;
    font-size: var(--text-l);
  }
  .num {
    color: var(--tomato-ink);
    font-size: var(--text-xl);
  }
  .ripe {
    background: var(--sun-soft);
    border: 2px solid var(--sun-line);
    border-radius: var(--radius-m);
    padding: var(--space-2) var(--space-3);
    font-weight: 700;
  }
  .grew {
    list-style: none;
    padding: var(--space-3);
    margin: 0;
    background: var(--white);
    border: 2px solid var(--cream-deep);
    border-radius: var(--radius-m);
    box-shadow: var(--shadow);
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: var(--space-3);
  }
  .grew li {
    display: grid;
    justify-items: center;
    font-weight: 700;
    animation: pop 0.45s var(--spring) both;
  }
  .practice {
    text-align: center;
    font-size: var(--text-s);
    color: var(--ink-soft);
    font-weight: 700;
    margin-bottom: var(--space-2);
  }
  .actions {
    width: 100%;
    display: grid;
    gap: var(--space-3);
    padding-top: var(--space-2);
  }
  @keyframes stepIn {
    from {
      opacity: 0;
      transform: translateX(14px);
    }
  }
  @keyframes pop {
    from {
      transform: scale(0.3);
      opacity: 0;
    }
  }
</style>
