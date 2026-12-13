const NON_TEXT_INPUT_TYPES = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'hidden',
  'image',
  'radio',
  'range',
  'reset',
  'submit',
]);

/** True when typing into the event target should not trigger single-key shortcuts. */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
  if (target instanceof HTMLInputElement) return !NON_TEXT_INPUT_TYPES.has(target.type);
  return false;
}

/** True when the target natively handles Enter/Space activation. */
export function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return !!target.closest('button, a, input, select, textarea, [role="button"], [role="tab"], [role="link"]');
}

/** True when a modal <dialog> (such as Sheet) is currently open. */
export function hasOpenDialog(): boolean {
  return typeof document !== 'undefined' && !!document.querySelector('dialog[open]');
}

/**
 * Common guard for single-key shortcuts: ignores modified keys, IME composition, repeats,
 * already-handled events, open modal dialogs (unless allowed), and text inputs (unless allowed).
 */
export function shouldIgnoreShortcut(
  e: KeyboardEvent,
  opts: { allowInInput?: boolean; allowInDialog?: boolean; allowRepeat?: boolean } = {},
): boolean {
  if (e.defaultPrevented || e.isComposing) return true;
  if (e.ctrlKey || e.metaKey || e.altKey) return true;
  if (!opts.allowRepeat && e.repeat) return true;
  if (!opts.allowInDialog && hasOpenDialog()) return true;
  if (!opts.allowInInput && isEditableTarget(e.target)) return true;
  return false;
}

/** Moves focus to the first enabled button inside `container`. */
export function focusFirstButton(container: HTMLElement | null | undefined): void {
  const btn = container?.querySelector<HTMLButtonElement>('button:not(:disabled)');
  btn?.focus({ preventScroll: true });
}

/**
 * ArrowUp / ArrowDown navigation between enabled buttons inside `container`
 * (e.g. stacked action buttons on Garden and round summary screens).
 */
export function handleVerticalArrowNav(e: KeyboardEvent, container: HTMLElement | null | undefined): boolean {
  if (!container || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return false;
  const buttons = [...container.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
  if (buttons.length < 2) return false;
  const idx = buttons.indexOf(document.activeElement as HTMLButtonElement);
  const delta = e.key === 'ArrowDown' ? 1 : -1;
  const next = idx < 0 ? (delta > 0 ? 0 : buttons.length - 1) : (idx + delta + buttons.length) % buttons.length;
  e.preventDefault();
  buttons[next].focus({ preventScroll: true });
  return true;
}
