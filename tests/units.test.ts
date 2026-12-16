import { describe, expect, it } from "vitest";
import {
  atomicToHuman,
  humanToAtomic,
  MAX_UNIT_INPUT_LENGTH,
  minUnitForDecimals,
  UNIT_PRESETS,
} from "@/lib/units";
import { UINT64_MAX_STR } from "@/lib/result";

describe("Atomic Unit Converter (lib/units.ts)", () => {
  it("exposes verified ZANO (12) and fUSD (4) presets", () => {
    const zano = UNIT_PRESETS.find((p) => p.id === "zano");
    const fusd = UNIT_PRESETS.find((p) => p.id === "fusd");
    expect(zano?.decimals).toBe(12);
    expect(fusd?.decimals).toBe(4);
  });

  describe("SPEC control examples", () => {
    it("converts 12.5 with 12 decimals -> 12500000000000 atomic", () => {
      const res = humanToAtomic("12.5", { decimals: 12 });
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.atomic).toBe(12500000000000n);
        expect(res.value.atomicString).toBe("12500000000000");
        expect(res.value.minUnit).toBe("0.000000000001");
      }
    });

    it("converts 0.0001 with 4 decimals -> 1 atomic", () => {
      const res = humanToAtomic("0.0001", { decimals: 4 });
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.atomic).toBe(1n);
        expect(res.value.atomicString).toBe("1");
      }
    });

    it("rejects 0.00001 with 4 decimals as EXCESS_PRECISION", () => {
      const res = humanToAtomic("0.00001", { decimals: 4 });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errors[0]?.code).toBe("EXCESS_PRECISION");
      }
    });

    it("converts 18446744073709551615 atomic with 12 decimals -> 18446744.073709551615", () => {
      const res = atomicToHuman(UINT64_MAX_STR, { decimals: 12 });
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.human).toBe("18446744.073709551615");
        expect(res.value.maxRepresentableHuman).toBe("18446744.073709551615");
      }
    });

    it("rejects 18446744073709551616 atomic in uint64 mode as UINT64_OVERFLOW", () => {
      const res = atomicToHuman("18446744073709551616", {
        decimals: 12,
        uint64Mode: true,
      });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errors[0]?.code).toBe("UINT64_OVERFLOW");
      }
    });
  });

  describe("Boundary & round-trip table (0, 4, 12, 18, 36 decimals)", () => {
    const roundTripCases: Array<{ decimals: number; human: string; atomic: string }> = [
      { decimals: 0, human: "0", atomic: "0" },
      { decimals: 0, human: "1", atomic: "1" },
      { decimals: 0, human: UINT64_MAX_STR, atomic: UINT64_MAX_STR },
      { decimals: 4, human: "0", atomic: "0" },
      { decimals: 4, human: "1844674407370955.1615", atomic: UINT64_MAX_STR },
      { decimals: 12, human: "0", atomic: "0" },
      { decimals: 12, human: "0.000000000001", atomic: "1" },
      { decimals: 12, human: "18446744.073709551615", atomic: UINT64_MAX_STR },
      { decimals: 18, human: "0.000000000000000001", atomic: "1" },
      { decimals: 18, human: "18.446744073709551615", atomic: UINT64_MAX_STR },
      {
        decimals: 36,
        human: `0.${"0".repeat(35)}1`,
        atomic: "1",
      },
    ];

    for (const tc of roundTripCases) {
      it(`round-trips ${tc.human} <-> ${tc.atomic} at ${tc.decimals} decimals`, () => {
        const toAtomic = humanToAtomic(tc.human, {
          decimals: tc.decimals,
          uint64Mode: true,
        });
        expect(toAtomic.ok).toBe(true);
        if (toAtomic.ok) {
          expect(toAtomic.value.atomicString).toBe(tc.atomic);
        }

        const toHuman = atomicToHuman(tc.atomic, {
          decimals: tc.decimals,
          uint64Mode: true,
        });
        expect(toHuman.ok).toBe(true);
        if (toHuman.ok) {
          expect(toHuman.value.human).toBe(tc.human);
        }
      });
    }

    it("handles zero variations cleanly", () => {
      const res = humanToAtomic("0.0000", { decimals: 4 });
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.atomic).toBe(0n);
        expect(res.value.normalizedHuman).toBe("0");
      }
    });

    it("allows values above uint64 when uint64Mode is false and emits a warning", () => {
      const res = atomicToHuman("18446744073709551616", {
        decimals: 12,
        uint64Mode: false,
      });
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.human).toBe("18446744.073709551616");
        expect(res.warnings.some((w) => w.code === "EXCEEDS_UINT64")).toBe(true);
      }
    });
  });

  describe("Validation & security limits", () => {
    it("rejects exponential notation, negative signs, plus signs, and ambiguous separators", () => {
      expect(humanToAtomic("1e12", { decimals: 12 }).ok).toBe(false);
      expect(humanToAtomic("-1", { decimals: 12 }).ok).toBe(false);
      expect(humanToAtomic("+1", { decimals: 12 }).ok).toBe(false);
      expect(humanToAtomic("1,000.5", { decimals: 12 }).ok).toBe(false);
      expect(humanToAtomic("1_000", { decimals: 12 }).ok).toBe(false);
      expect(humanToAtomic("1 000", { decimals: 12 }).ok).toBe(false);
      expect(atomicToHuman("1.0", { decimals: 12 }).ok).toBe(false);
    });

    it("rejects input exceeding 128 characters and decimals outside 0..36", () => {
      const longStr = "1".repeat(MAX_UNIT_INPUT_LENGTH + 1);
      const longRes = atomicToHuman(longStr, { decimals: 12, uint64Mode: false });
      expect(longRes.ok).toBe(false);
      if (!longRes.ok) {
        expect(longRes.errors[0]?.code).toBe("INPUT_TOO_LONG");
      }

      expect(humanToAtomic("1", { decimals: -1 }).ok).toBe(false);
      expect(humanToAtomic("1", { decimals: 37 }).ok).toBe(false);
      expect(humanToAtomic("1", { decimals: 1.5 }).ok).toBe(false);
    });

    it("computes minUnitForDecimals accurately", () => {
      expect(minUnitForDecimals(0)).toBe("1");
      expect(minUnitForDecimals(4)).toBe("0.0001");
      expect(minUnitForDecimals(12)).toBe("0.000000000001");
    });
  });
});
