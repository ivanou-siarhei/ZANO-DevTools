import { describe, expect, it } from "vitest";
import { inspectJson, JSON_LIMITS } from "@/lib/json-inspector";
import { UINT64_MAX_STR } from "@/lib/result";

describe("JSON Inspector (lib/json-inspector.ts)", () => {
  describe("SPEC control examples", () => {
    it('preserves {"amount":18446744073709551615} without precision loss and flags unsafe integer', () => {
      const res = inspectJson(`{"amount":${UINT64_MAX_STR}}`);
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.formattedJson).toContain(UINT64_MAX_STR);
        expect(res.value.summary.unsafeIntegerCount).toBe(1);
        expect(res.value.findings).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              category: "unsafe-integer",
              pointer: "/amount",
              rawLexeme: UINT64_MAX_STR,
            }),
          ]),
        );
      }
    });

    it('detects escaped duplicate key in {"x":1,"\\u0078":2}', () => {
      const res = inspectJson('{"x":1,"\\u0078":2}');
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.summary.duplicateKeyCount).toBe(1);
        expect(res.value.findings).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              category: "duplicate-key",
              pointer: "/x",
            }),
          ]),
        );
      }
    });
  });

  describe("Decimals, exponents, prototype keys & invalid JSON", () => {
    it("marks decimal and exponential numbers as requiring separate analysis", () => {
      const res = inspectJson('{"rate": 0.1, "exp": 1e20}');
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.summary.decimalOrExponentCount).toBe(2);
        expect(
          res.value.findings.filter((f) => f.category === "decimal-or-exponent"),
        ).toHaveLength(2);
      }
    });

    it("flags __proto__ / constructor keys without polluting Object.prototype", () => {
      const res = inspectJson('{"__proto__":{"polluted":true},"safe":1}');
      expect(res.ok).toBe(true);
      expect(({} as Record<string, unknown>).polluted).toBeUndefined();
      if (res.ok) {
        expect(res.value.findings.some((f) => f.category === "prototype-key")).toBe(true);
      }
    });

    it("rejects invalid JSON syntax and JSONC comments", () => {
      expect(inspectJson("{invalid}").ok).toBe(false);
      expect(inspectJson('{"a": 1,}').ok).toBe(false);
      expect(inspectJson('// comment\n{"a": 1}').ok).toBe(false);
    });
  });

  describe("Resource limits (1 MiB, depth 64, 50k nodes, 256-char numeric lexeme)", () => {
    it("rejects oversized input (> 1 MiB)", () => {
      const oversized = `{"s":"${"a".repeat(JSON_LIMITS.maxBytes + 10)}"}`;
      const res = inspectJson(oversized);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errors[0]?.code).toBe("INPUT_TOO_LARGE");
      }
    });

    it("rejects nesting deeper than 64", () => {
      const deep = `${"[".repeat(65)}1${"]".repeat(65)}`;
      const res = inspectJson(deep);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errors[0]?.code).toBe("MAX_DEPTH_EXCEEDED");
      }
    });

    it("rejects node count exceeding custom/app limit", () => {
      const many = `[${Array.from({ length: 120 }, () => "1").join(",")}]`;
      const res = inspectJson(many, { maxNodes: 100 });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errors[0]?.code).toBe("MAX_NODES_EXCEEDED");
      }
    });

    it("rejects numeric lexemes longer than 256 characters", () => {
      const longNum = `{"n":${"9".repeat(257)}}`;
      const res = inspectJson(longNum);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errors[0]?.code).toBe("NUMBER_LEXEME_TOO_LONG");
      }
    });
  });
});
