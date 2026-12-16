import {
  createScanner,
  printParseErrorCode,
  visit,
  type ParseErrorCode,
} from "jsonc-parser";

/** Numeric mirror of jsonc-parser's ambient const enum SyntaxKind (compatible with isolatedModules). */
const TOKEN = {
  OpenBrace: 1,
  CloseBrace: 2,
  OpenBracket: 3,
  CloseBracket: 4,
  Comma: 5,
  Colon: 6,
  NullKeyword: 7,
  TrueKeyword: 8,
  FalseKeyword: 9,
  StringLiteral: 10,
  NumericLiteral: 11,
  LineCommentTrivia: 12,
  BlockCommentTrivia: 13,
  EOF: 17,
} as const;
import {
  err,
  MAX_SAFE_INTEGER_BIGINT,
  MIN_SAFE_INTEGER_BIGINT,
  ok,
  type Result,
  UINT64_MAX,
  type ValidationError,
  type Warning,
} from "./result";

export interface JsonLimits {
  maxBytes: number;
  maxDepth: number;
  maxNodes: number;
  maxNumberLexemeLength: number;
}

export const JSON_LIMITS: JsonLimits = {
  maxBytes: 1024 * 1024, // 1 MiB
  maxDepth: 64,
  maxNodes: 50_000,
  maxNumberLexemeLength: 256,
};

export type JsonFindingCategory =
  "unsafe-integer" | "decimal-or-exponent" | "duplicate-key" | "prototype-key";

export interface JsonFinding {
  category: JsonFindingCategory;
  pointer: string;
  rawLexeme: string;
  message: string;
  detail?: string;
}

export interface JsonInspectionSummary {
  byteLength: number;
  nodeCount: number;
  maxDepth: number;
  numberCount: number;
  unsafeIntegerCount: number;
  decimalOrExponentCount: number;
  duplicateKeyCount: number;
}

export interface JsonInspectionResult {
  formattedJson: string;
  findings: JsonFinding[];
  summary: JsonInspectionSummary;
}

function escapeJsonPointerSegment(segment: string): string {
  return segment.replace(/~/g, "~0").replace(/\//g, "~1");
}

function buildPointer(segments: readonly string[]): string {
  if (segments.length === 0) {
    return "/";
  }
  return `/${segments.map(escapeJsonPointerSegment).join("/")}`;
}

/**
 * Losslessly pretty-prints valid strict JSON using jsonc-parser's scanner.
 * Preserves exact numeric lexemes AND duplicate keys without ever instantiating JS objects.
 */
function formatLosslessJson(raw: string): string {
  const scanner = createScanner(raw, true);
  const out: string[] = [];
  let indent = 0;

  interface ContainerState {
    kind: "object" | "array";
    hasItems: boolean;
  }
  const stack: ContainerState[] = [];

  const newline = () => `\n${"  ".repeat(indent)}`;

  let token = scanner.scan() as number;
  while (token !== TOKEN.EOF) {
    const text = scanner.getTokenValue();
    const rawToken = raw.slice(
      scanner.getTokenOffset(),
      scanner.getTokenOffset() + scanner.getTokenLength(),
    );

    switch (token) {
      case TOKEN.OpenBrace: {
        out.push("{");
        stack.push({ kind: "object", hasItems: false });
        indent += 1;
        break;
      }
      case TOKEN.CloseBrace: {
        const top = stack.pop();
        indent = Math.max(0, indent - 1);
        if (top?.hasItems) {
          out.push(newline());
        }
        out.push("}");
        break;
      }
      case TOKEN.OpenBracket: {
        out.push("[");
        stack.push({ kind: "array", hasItems: false });
        indent += 1;
        break;
      }
      case TOKEN.CloseBracket: {
        const top = stack.pop();
        indent = Math.max(0, indent - 1);
        if (top?.hasItems) {
          out.push(newline());
        }
        out.push("]");
        break;
      }
      case TOKEN.Colon: {
        out.push(": ");
        break;
      }
      case TOKEN.Comma: {
        out.push(",");
        out.push(newline());
        break;
      }
      case TOKEN.StringLiteral:
      case TOKEN.NumericLiteral:
      case TOKEN.TrueKeyword:
      case TOKEN.FalseKeyword:
      case TOKEN.NullKeyword: {
        const top = stack[stack.length - 1];
        const prev = out[out.length - 1];
        if (top && !top.hasItems && (prev === "{" || prev === "[")) {
          top.hasItems = true;
          out.push(newline());
        }
        // Preserve rawToken verbatim for numbers and strings (keeps exact lexemes & escapes)
        out.push(rawToken || text);
        break;
      }
      default:
        break;
    }

    token = scanner.scan() as number;
  }

  return out.join("");
}

export function inspectJson(
  rawInput: string,
  limits: Partial<typeof JSON_LIMITS> = {},
): Result<JsonInspectionResult> {
  const maxBytes = limits.maxBytes ?? JSON_LIMITS.maxBytes;
  const maxDepth = limits.maxDepth ?? JSON_LIMITS.maxDepth;
  const maxNodes = limits.maxNodes ?? JSON_LIMITS.maxNodes;
  const maxNumberLexemeLength =
    limits.maxNumberLexemeLength ?? JSON_LIMITS.maxNumberLexemeLength;

  if (rawInput.trim().length === 0) {
    return err({
      code: "EMPTY_INPUT",
      field: "json",
      message: "Enter or load a JSON document to inspect.",
    });
  }

  const byteLength = new TextEncoder().encode(rawInput).byteLength;
  if (byteLength > maxBytes) {
    return err({
      code: "INPUT_TOO_LARGE",
      field: "json",
      message: `JSON input (${byteLength.toLocaleString("en-US")} bytes) exceeds the ${maxBytes.toLocaleString("en-US")}-byte (1 MiB) application limit.`,
    });
  }

  // Pre-scan for strict JSON compliance (reject comments) and numeric lexeme length before full visit
  const preScanner = createScanner(rawInput, false);
  let scanToken = preScanner.scan() as number;
  while (scanToken !== TOKEN.EOF) {
    if (scanToken === TOKEN.LineCommentTrivia || scanToken === TOKEN.BlockCommentTrivia) {
      return err({
        code: "COMMENTS_NOT_ALLOWED",
        field: "json",
        message: "Comments are not valid strict JSON (RFC 8259).",
      });
    }
    if (scanToken === TOKEN.NumericLiteral) {
      const len = preScanner.getTokenLength();
      if (len > maxNumberLexemeLength) {
        return err({
          code: "NUMBER_LEXEME_TOO_LONG",
          field: "json",
          message: `Numeric lexeme length (${len}) exceeds the ${maxNumberLexemeLength}-character application limit.`,
        });
      }
    }
    scanToken = preScanner.scan() as number;
  }

  const findings: JsonFinding[] = [];
  const syntaxErrors: ValidationError[] = [];
  let abortError: ValidationError | null = null;

  interface ObjectFrame {
    kind: "object";
    pendingKey: string | null;
    seenKeys: Map<string, string>;
  }
  interface ArrayFrame {
    kind: "array";
    index: number;
  }
  type Frame = ObjectFrame | ArrayFrame;

  const frames: Frame[] = [];
  const pathSegments: string[] = [];

  let nodeCount = 0;
  let observedMaxDepth = 0;
  let numberCount = 0;
  let unsafeIntegerCount = 0;
  let decimalOrExponentCount = 0;
  let duplicateKeyCount = 0;

  const currentPointerForValue = (): string => {
    const parent = frames[frames.length - 1];
    if (!parent) {
      return "/";
    }
    if (parent.kind === "object" && parent.pendingKey !== null) {
      return buildPointer([...pathSegments, parent.pendingKey]);
    }
    if (parent.kind === "array") {
      return buildPointer([...pathSegments, String(parent.index)]);
    }
    return buildPointer(pathSegments);
  };

  const registerNode = (): boolean => {
    nodeCount += 1;
    if (nodeCount > maxNodes) {
      abortError = {
        code: "MAX_NODES_EXCEEDED",
        field: "json",
        message: `JSON exceeds the ${maxNodes.toLocaleString("en-US")}-node application limit.`,
      };
      return false;
    }
    return true;
  };

  const pushContainer = (kind: "object" | "array"): boolean => {
    if (abortError) return false;
    if (!registerNode()) return false;

    const parent = frames[frames.length - 1];
    if (parent?.kind === "object" && parent.pendingKey !== null) {
      pathSegments.push(parent.pendingKey);
    } else if (parent?.kind === "array") {
      pathSegments.push(String(parent.index));
    }

    const nextDepth = frames.length + 1;
    if (nextDepth > observedMaxDepth) {
      observedMaxDepth = nextDepth;
    }
    if (nextDepth > maxDepth) {
      abortError = {
        code: "MAX_DEPTH_EXCEEDED",
        field: "json",
        pointer: buildPointer(pathSegments),
        message: `JSON nesting depth exceeds the application limit of ${maxDepth}.`,
      };
      return false;
    }

    if (kind === "object") {
      frames.push({ kind: "object", pendingKey: null, seenKeys: new Map() });
    } else {
      frames.push({ kind: "array", index: 0 });
    }
    return true;
  };

  const popContainer = (): void => {
    frames.pop();
    const parent = frames[frames.length - 1];
    if (parent?.kind === "object") {
      pathSegments.pop();
      parent.pendingKey = null;
    } else if (parent?.kind === "array") {
      pathSegments.pop();
      parent.index += 1;
    }
  };

  visit(
    rawInput,
    {
      onObjectBegin: () => {
        if (!pushContainer("object")) {
          return false;
        }
        return undefined;
      },
      onObjectProperty: (property: string, offset: number, length: number) => {
        if (abortError) return;
        const top = frames[frames.length - 1];
        if (!top || top.kind !== "object") return;

        const rawKeyLexeme = rawInput.slice(offset, offset + length);
        top.pendingKey = property;
        const propPointer = buildPointer([...pathSegments, property]);

        if (
          property === "__proto__" ||
          property === "constructor" ||
          property === "prototype"
        ) {
          findings.push({
            category: "prototype-key",
            pointer: propPointer,
            rawLexeme: rawKeyLexeme,
            message: `Key "${property}" can trigger prototype pollution if merged into plain JS objects.`,
          });
        }

        const firstRaw = top.seenKeys.get(property);
        if (firstRaw !== undefined) {
          duplicateKeyCount += 1;
          const escapedNote =
            firstRaw !== rawKeyLexeme
              ? ` (escaped representation ${rawKeyLexeme} matches earlier key ${firstRaw})`
              : "";
          findings.push({
            category: "duplicate-key",
            pointer: propPointer,
            rawLexeme: rawKeyLexeme,
            message: `Duplicate object key "${property}"${escapedNote}. Standard JSON.parse silently overwrites earlier values.`,
          });
        } else {
          top.seenKeys.set(property, rawKeyLexeme);
        }
      },
      onObjectEnd: () => {
        if (abortError) return;
        popContainer();
      },
      onArrayBegin: () => {
        if (!pushContainer("array")) {
          return false;
        }
        return undefined;
      },
      onArrayEnd: () => {
        if (abortError) return;
        popContainer();
      },
      onLiteralValue: (_value: unknown, offset: number, length: number) => {
        if (abortError) return;
        if (!registerNode()) return;

        const rawLexeme = rawInput.slice(offset, offset + length);
        const pointer = currentPointerForValue();

        // Detect numeric literal strictly from raw lexeme (first char is '-' or digit)
        if (/^-?[0-9]/.test(rawLexeme)) {
          numberCount += 1;

          if (/^-?(0|[1-9][0-9]*)$/.test(rawLexeme)) {
            const big = BigInt(rawLexeme);
            if (big < MIN_SAFE_INTEGER_BIGINT || big > MAX_SAFE_INTEGER_BIGINT) {
              unsafeIntegerCount += 1;
              const numVal = Number(rawLexeme);
              const fitsUint64 = big >= 0n && big <= UINT64_MAX;
              const lossNote = !Number.isFinite(numVal)
                ? "Overflows JS Number to Infinity."
                : BigInt(numVal) === big
                  ? "Exact in IEEE 754 double, but outside safe integer range (further arithmetic is unsafe)."
                  : `Standard JSON.parse rounds this to ${BigInt(numVal).toString()}.`;

              findings.push({
                category: "unsafe-integer",
                pointer,
                rawLexeme,
                message: `Integer outside JS safe range (-(2^53-1)..2^53-1). ${lossNote}`,
                detail: fitsUint64 ? "Fits uint64 (0..18446744073709551615)." : undefined,
              });
            }
          } else {
            decimalOrExponentCount += 1;
            findings.push({
              category: "decimal-or-exponent",
              pointer,
              rawLexeme,
              message:
                "Decimal or exponential JSON number — requires separate decimal/floating-point precision analysis (not verified as an exact integer).",
            });
          }
        }

        const parent = frames[frames.length - 1];
        if (parent?.kind === "object") {
          parent.pendingKey = null;
        } else if (parent?.kind === "array") {
          parent.index += 1;
        }
      },
      onError: (error: ParseErrorCode, offset: number) => {
        if (abortError) return;
        if (syntaxErrors.length < 5) {
          syntaxErrors.push({
            code: "JSON_SYNTAX_ERROR",
            field: "json",
            message: `JSON syntax error (${printParseErrorCode(error)}) at character offset ${offset}.`,
          });
        }
      },
    },
    {
      disallowComments: true,
      allowTrailingComma: false,
      allowEmptyContent: false,
    },
  );

  if (abortError) {
    return err(abortError);
  }

  if (syntaxErrors.length > 0) {
    return err(syntaxErrors);
  }

  const formattedJson = formatLosslessJson(rawInput);

  const warnings: Warning[] = [];
  if (duplicateKeyCount > 0) {
    warnings.push({
      code: "DUPLICATE_KEYS_FOUND",
      field: "json",
      message: `Detected ${duplicateKeyCount} duplicate key(s). Standard JSON.parse would silently drop earlier values.`,
    });
  }
  if (unsafeIntegerCount > 0) {
    warnings.push({
      code: "UNSAFE_INTEGERS_FOUND",
      field: "json",
      message: `Detected ${unsafeIntegerCount} integer(s) outside JavaScript safe integer range.`,
    });
  }
  if (decimalOrExponentCount > 0) {
    warnings.push({
      code: "DECIMALS_REQUIRE_ANALYSIS",
      field: "json",
      message: `Detected ${decimalOrExponentCount} decimal/exponential number(s) requiring separate analysis.`,
    });
  }

  return ok(
    {
      formattedJson,
      findings,
      summary: {
        byteLength,
        nodeCount,
        maxDepth: observedMaxDepth,
        numberCount,
        unsafeIntegerCount,
        decimalOrExponentCount,
        duplicateKeyCount,
      },
    },
    warnings,
  );
}
