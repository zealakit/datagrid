/**
 * Stable error codes thrown by Core. Messages never embed row/column IDs (they can be sensitive);
 * the offending values are in `error.details`.
 */
export type GridErrorCode =
  | "DG0001" // duplicate row ID
  | "DG0002" // duplicate column ID
  | "DG0003" // store disposed
  | "DG0004" // command issued during a notification pass
  | "DG0005" // selection change while an edit session is active
  | "DG0006" // cell address does not exist
  | "DG0007" // unknown row/column/header ID
  | "DG0008" // invalid size or size constraint
  | "DG0009" // invalid header configuration
  | "DG0010" // duplicate module name
  | "DG0011" // two view stages of the same kind
  | "DG0012"; // invalid row patch order

export type GridErrorOptions = {
  readonly cause?: unknown;
  readonly details?: Readonly<Record<string, unknown>>;
};

export type GridErrorInfo = {
  readonly code: GridErrorCode;
  readonly details: Readonly<Record<string, unknown>>;
};

/** Base error for state/usage violations. */
export class GridError extends Error implements GridErrorInfo {
  readonly code: GridErrorCode;
  readonly details: Readonly<Record<string, unknown>>;

  constructor(code: GridErrorCode, message: string, options?: GridErrorOptions) {
    super(
      `${message} [${code}]`,
      options?.cause === undefined ? undefined : { cause: options.cause },
    );
    this.name = "GridError";
    this.code = code;
    this.details = Object.freeze({ ...options?.details });
  }
}

/** Invalid numeric input (sizes, indexes). Still a `RangeError` for existing callers. */
export class GridRangeError extends RangeError implements GridErrorInfo {
  readonly code: GridErrorCode;
  readonly details: Readonly<Record<string, unknown>>;

  constructor(code: GridErrorCode, message: string, options?: GridErrorOptions) {
    super(
      `${message} [${code}]`,
      options?.cause === undefined ? undefined : { cause: options.cause },
    );
    this.name = "GridRangeError";
    this.code = code;
    this.details = Object.freeze({ ...options?.details });
  }
}
