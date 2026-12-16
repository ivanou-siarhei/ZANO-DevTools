import { describe, expect, it } from "vitest";
import { inspectIntegerPrecision } from "@/lib/precision";
import { UINT64_MAX_STR } from "@/lib/result";

describe("Precision Inspector (lib/precision.ts)", () => {
  describe("SPEC control examples", () => {
    it("9007199254740993 -> Number represents 9007199254740992, absolute error 1", () => {
      const res = inspectIntegerPrecision("9007199254740993");
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.exactString).toBe("9007199254740993");
        expect(res.value.representedIntegerString).toBe("9007199254740992");
        expect(res.value.absoluteError).toBe(1n);
        expect(res.value.isSafeInteger).toBe(false);
        expect(res.value.isExactRepresentable).toBe(false);
        expect(res.value.risk).toBe("corrupted");
      }
    });

    it("9007199254740992 -> exactly representable, but NOT a safe integer", () => {
      const res = inspectIntegerPrecision("9007199254740992");
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.exactString).toBe("9007199254740992");
        expect(res.value.representedIntegerString).toBe("9007199254740992");
        expect(res.value.absoluteError).toBe(0n);
        expect(res.value.isExactRepresentable).toBe(true);
        expect(res.value.isSafeInteger).toBe(false);
        expect(res.value.risk).toBe("unsafe-exact");
      }
    });
  });

  describe("Boundary cases & Infinity/NaN safety", () => {
    it("treats 0 and MAX_SAFE_INTEGER (9007199254740991) and -9007199254740991 as safe", () => {
      for (const val of ["0", "9007199254740991", "-9007199254740991"]) {
        const res = inspectIntegerPrecision(val);
        expect(res.ok).toBe(true);
        if (res.ok) {
          expect(res.value.isSafeInteger).toBe(true);
          expect(res.value.isExactRepresentable).toBe(true);
          expect(res.value.absoluteError).toBe(0n);
          expect(res.value.risk).toBe("safe");
        }
      }
    });

    it("shows exact precision loss for uint64 max (18446744073709551615)", () => {
      const res = inspectIntegerPrecision(UINT64_MAX_STR);
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.fitsUint64).toBe(true);
        expect(res.value.representedIntegerString).toBe("18446744073709551616");
        expect(res.value.absoluteError).toBe(1n);
        expect(res.value.risk).toBe("corrupted");
      }
    });

    it("handles huge integers that overflow JS Number to Infinity without throwing", () => {
      const huge = "9".repeat(320);
      const res = inspectIntegerPrecision(huge);
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.isFiniteNumber).toBe(false);
        expect(res.value.jsNumberDisplay).toBe("Infinity");
        expect(res.value.representedInteger).toBeNull();
        expect(res.value.absoluteError).toBeNull();
        expect(res.value.risk).toBe("overflow-infinity");
      }
    });

    it("rejects Infinity, NaN, decimals, exponential notation, and non-integers", () => {
      for (const invalid of ["Infinity", "-Infinity", "NaN", "12.5", "1e20", "abc", ""]) {
        const res = inspectIntegerPrecision(invalid);
        expect(res.ok).toBe(false);
      }
    });
  });
});
