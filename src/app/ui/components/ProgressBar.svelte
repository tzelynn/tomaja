<script lang="ts">
  let { value, label = 'Progress' }: { value: number; label?: string } = $props();
  const pct = $derived(Math.round(Math.max(0, Math.min(1, value)) * 100));
</script>

<div class="bar" role="progressbar" aria-label={label} aria-valuemin="0" aria-valuemax="100" aria-valuenow={pct}>
  <div class="fill" style:width="{pct}%"></div>
</div>

<style>
  .bar {
    height: 14px;
    border-radius: var(--radius-full);
    background: var(--cream-deep);
    box-shadow: inset 0 2px 3px rgba(59, 47, 47, 0.08);
    overflow: hidden;
    flex: 1;
  }
  .fill {
    position: relative;
    height: 100%;
    min-width: 0;
    background: linear-gradient(90deg, var(--leaf), #63b572);
    border-radius: inherit;
    transition: width 0.45s var(--spring);
  }
  .fill::after {
    content: '';
    position: absolute;
    inset: 3px 6px auto 6px;
    height: 4px;
    border-radius: var(--radius-full);
    background: rgba(255, 255, 255, 0.35);
  }
</style>
