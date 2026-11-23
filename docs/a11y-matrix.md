# Accessibility test matrix (manual, per release)

Automated coverage lives in `packages/react/tests/a11y-i18n.test.tsx` (axe-core over Base and every
Prebuilt feature combination in jsdom). It cannot judge screen-reader output, so run this checklist
before each release and record the results below.

## Environments

| Screen reader | Browser                     | Platform |
| ------------- | --------------------------- | -------- |
| NVDA          | Firefox, Chrome             | Windows  |
| JAWS          | Chrome                      | Windows  |
| VoiceOver     | Safari                      | macOS    |
| VoiceOver     | Safari                      | iOS      |
| TalkBack      | Chrome                      | Android  |

## Scenarios (each per environment, Prebuilt and a Base grid)

1. **Enter the grid** with Tab: focus lands on the active cell (or the first cell) and its row/column
   position and header are announced.
2. **Navigate** with arrows, Home/End, Page Up/Down: each move announces the new cell and its headers.
3. **Read headers**: column and row headers are announced with the cell; sort state is announced if sorting is on.
4. **Edit**: Enter/F2 opens the editor labelled "Edit <column>"; Escape returns focus to the cell.
5. **Validation error**: invalid commit keeps the editor, the error is announced (`aria-describedby`),
   `aria-invalid` is set.
6. **Range announcement**: Shift+Arrow extends the range; the app-owned announcement hook reports the extent.
7. **Sort change** and **group/row expand** announce the new state (app-owned text or Prebuilt messages).
8. **Tab behavior**: default `navigate` clamps; with `tabBehavior: "exit"` Tab leaves the grid.
9. **RTL**: with `dir="rtl"` the arrows move in reading direction and headers/cells are announced in order.
10. **Touch (iOS/Android)**: tap selects, long-press then drag extends a range, swipe still scrolls.

## IME (manual)

Safari and Firefox: Japanese, Simplified Chinese, Korean and Vietnamese (Telex). Verify composition is
never committed or navigated mid-way, and note whether the first composed character is kept when type-to-edit
opens the editor.

## Results

| Date | Release | Environment | Result | Known issues |
| ---- | ------- | ----------- | ------ | ------------ |
|      |         |             | not run |              |

Known issues are copied into the package README when found.
