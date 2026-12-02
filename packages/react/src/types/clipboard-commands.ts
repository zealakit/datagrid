import type { ClipboardEventHandler } from "react";

export type DataGridClipboardProps = {
  readonly onCopy: ClipboardEventHandler<HTMLElement>;
  readonly onCut: ClipboardEventHandler<HTMLElement>;
  readonly onPaste: ClipboardEventHandler<HTMLElement>;
};

export type DataGridClipboardResult = {
  readonly clipboardProps: DataGridClipboardProps;
};
