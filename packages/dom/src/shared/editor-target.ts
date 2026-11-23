/**
 * Clipboard and history shortcuts must leave native editor text behavior
 * alone. This is intentionally DOM-only and stays in the adapter.
 */
export function isEditorTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) {
    return false;
  }

  return Boolean(
    target.closest(
      'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]',
    ),
  );
}
