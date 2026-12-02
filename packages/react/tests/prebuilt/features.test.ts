import { describe, expect, it } from "vitest";
import { resolveSimpleFeatures } from "../../src/components/prebuilt/features.js";
import type { DataGridFeatures } from "../../src/components/prebuilt/types.js";

const editableContext = {
  hasEditableColumns: true,
  hasSingleWriter: true,
  hasBatchWriter: true,
} as const;

const readOnlyContext = {
  hasEditableColumns: false,
  hasSingleWriter: false,
  hasBatchWriter: false,
} as const;

describe("Simple feature resolution", () => {
  it("uses predictable defaults", () => {
    const features = resolveSimpleFeatures(undefined, editableContext);

    expect(features.selection).toBe("cell");
    expect(features.editing).toBe(true);
    expect(features.clipboard).toEqual({ copy: false, cut: false, paste: false });
    expect(features.history).toBeUndefined();
    expect(features.columnResizing).toBe(false);
    expect(features.rowResizing).toBe(false);
    expect(features.rowHeaders).toBe(false);
    expect(features.signature).toContain("history:off");
  });

  it("disables editing without a writer or editable column", () => {
    expect(resolveSimpleFeatures(undefined, readOnlyContext).editing).toBe(false);
    expect(
      resolveSimpleFeatures(
        { editing: true },
        { ...editableContext, hasSingleWriter: false, hasBatchWriter: false },
      ).editing,
    ).toBe(false);
    expect(resolveSimpleFeatures({ editing: false }, editableContext).editing).toBe(false);
    expect(
      resolveSimpleFeatures(undefined, { ...editableContext, hasSingleWriter: false }).editing,
    ).toBe(true);
  });

  it("enables range selection explicitly and disables selection entirely", () => {
    expect(resolveSimpleFeatures({ selection: "range" }, editableContext).selection).toBe("range");
    expect(resolveSimpleFeatures({ selection: false }, editableContext).selection).toBe(false);
  });

  it("gates clipboard copy/cut/paste by selection, editing, and batch writes", () => {
    expect(resolveSimpleFeatures({ clipboard: true }, editableContext).clipboard).toEqual({
      copy: true,
      cut: true,
      paste: true,
    });
    expect(resolveSimpleFeatures({ clipboard: { copy: true } }, editableContext).clipboard).toEqual(
      {
        copy: true,
        cut: false,
        paste: false,
      },
    );
    expect(
      resolveSimpleFeatures({ clipboard: true }, { ...editableContext, hasBatchWriter: false })
        .clipboard,
    ).toEqual({ copy: true, cut: false, paste: false });
    expect(
      resolveSimpleFeatures({ clipboard: true, selection: false }, editableContext).clipboard,
    ).toEqual({ copy: false, cut: false, paste: false });
    expect(
      resolveSimpleFeatures({ clipboard: true, editing: false }, editableContext).clipboard,
    ).toEqual({ copy: true, cut: false, paste: false });
  });

  it("enables history only with a batch writer and forwards the limit", () => {
    expect(resolveSimpleFeatures({ history: true }, editableContext).history).toEqual({
      enabled: true,
      recordCommittedValues: true,
    });
    expect(resolveSimpleFeatures({ history: { limit: 25 } }, editableContext).history).toEqual({
      enabled: true,
      recordCommittedValues: true,
      limit: 25,
    });
    expect(
      resolveSimpleFeatures({ history: true }, { ...editableContext, hasBatchWriter: false })
        .history,
    ).toBeUndefined();
    expect(
      resolveSimpleFeatures({ history: { limit: 0 } }, editableContext).history,
    ).toBeUndefined();
    expect(resolveSimpleFeatures({ history: { limit: 0 } }, editableContext).signature).toContain(
      "history:off",
    );
  });

  it("treats row resizing as requiring row headers and keeps resizing presentation-only", () => {
    const features = resolveSimpleFeatures(
      { columnResizing: true, rowResizing: true },
      editableContext,
    );

    expect(features.columnResizing).toBe(true);
    expect(features.rowResizing).toBe(true);
    expect(features.rowHeaders).toBe(true);
    expect(features.signature).not.toContain("columnResizing");
    expect(features.signature).not.toContain("rowResizing");
  });

  it("changes the instance signature only for creation-time options, not capabilities", () => {
    const base = resolveSimpleFeatures({ columnResizing: true }, editableContext);
    const same = resolveSimpleFeatures(
      { columnResizing: false, rowHeaders: true } satisfies DataGridFeatures,
      editableContext,
    );
    const capabilityOnly = resolveSimpleFeatures(
      { selection: "range", editing: false },
      editableContext,
    );
    const historyChanged = resolveSimpleFeatures({ history: true }, editableContext);

    expect(base.signature).toBe(same.signature);
    expect(capabilityOnly.signature).toBe(base.signature);
    expect(historyChanged.signature).not.toBe(base.signature);
    expect(
      resolveSimpleFeatures({ history: true }, { ...editableContext, hasBatchWriter: false })
        .signature,
    ).not.toBe(resolveSimpleFeatures({ history: true }, editableContext).signature);
  });
});
