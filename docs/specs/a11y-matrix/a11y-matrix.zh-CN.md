# Accessibility test matrix (manual, per release)

自动化测试覆盖位于 `packages/react/tests/a11y-i18n.test.tsx`（在 `jsdom` 中针对 Base 和所有 Prebuilt 功能组合运行 `axe-core`）。它无法评估屏幕阅读器的输出效果，因此请在每次发布前运行此检查清单并在下方记录结果。

## Environments

| 屏幕阅读器 | 浏览器          | 平台    |
| ---------- | --------------- | ------- |
| NVDA       | Firefox, Chrome | Windows |
| JAWS       | Chrome          | Windows |
| VoiceOver  | Safari          | macOS   |
| VoiceOver  | Safari          | iOS     |
| TalkBack   | Chrome          | Android |

## Scenarios (each per environment, Prebuilt and a Base grid)

1. **进入网格**（使用 `Tab`）：焦点落在活动单元格（或第一个单元格）上，并播报其行/列位置及表头。
2. **导航**（使用方向键、`Home`/`End`、`Page Up`/`Page Down`）：每次移动都会播报新单元格及其表头。
3. **朗读表头**：列头和行头与单元格一起播报；如果开启了排序，也会播报排序状态。
4. **编辑**：`Enter`/`F2` 打开标有 `"Edit <column>"` 的编辑器；`Escape` 将焦点返回到单元格。
5. **校验错误**：无效提交会保留编辑器，错误信息会被播报（`aria-describedby`），并设置 `aria-invalid`。
6. **选区播报**：`Shift+Arrow` 扩展选区；应用自有的播报 hook 会报告选区范围。
7. **排序变更**与**分组/行展开**会播报新状态（应用自有文本或 Prebuilt 消息）。
8. **Tab 行为**：默认 `navigate` 限制在网格内；当 `tabBehavior: "exit"` 时，`Tab` 离开网格。
9. **RTL**：当 `dir="rtl"` 时，方向键按阅读方向移动，且表头/单元格按顺序播报。
10. **触控（iOS/Android）**：轻触选择，长按后拖动扩展选区，滑动仍可正常滚动。

## IME (manual)

Safari 和 Firefox：日语、简体中文、韩语和越南语（Telex）。验证输入法组合（composition）绝不会在中途被提交或触发导航，并记录在“键入即编辑”打开编辑器时第一个组合字符是否被保留。

## Results

| 日期 | 发布版本 | 环境 | 结果    | 已知问题 |
| ---- | -------- | ---- | ------- | -------- |
|      |          |      | not run |          |

发现已知问题时，请将其复制到包的 `README` 中。
