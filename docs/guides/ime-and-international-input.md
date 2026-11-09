# IME and international input

The React keyboard bridge treats composition as editor-owned input.

- `nativeEvent.isComposing` and legacy `keyCode === 229` suppress grid commands and
  `preventDefault`.
- Printable type-to-edit starts only after composition ends.
- A composing text key is not duplicated into a new edit session.
- The editor receives the native text input normally.

## Editor checklist

- Do not call `commit()` on every input change if an IME candidate window is open.
- Let the browser compose text in the input.
- Commit explicitly on Enter/Save or the application's chosen action, not composition events.
- Test with the actual browser/OS IME; jsdom tests cannot verify real composition behavior.
- Keep Vietnamese/Unicode text intact. The TSV codec preserves Unicode and quoted special
  characters; tests cover Vietnamese text.

## Known limits

- No cross-browser/OS IME certification is claimed.
- Chromium E2E does not exercise a real IME.
- The editor owns its keys by `preventDefault`/`stopPropagation`; ownership is not inferred from
  DOM focus.
