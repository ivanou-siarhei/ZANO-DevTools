import { describe, expect, it } from "vitest";
import {
  formatExactSupplyRatioPercent,
  inspectAssetDescriptorJson,
  validateAssetId,
} from "@/lib/asset-inspector";
import { UINT64_MAX_STR } from "@/lib/result";

const VALID_ID_UPPER = "86143388BD056A8F0BAB669F78F14873FAC8E2DD8D57898CDB725A2D5E2E4F8F";
const VALID_ID_LOWER = VALID_ID_UPPER.toLowerCase();

describe("Asset Inspector (lib/asset-inspector.ts)", () => {
  describe("Asset ID validation", () => {
    it("accepts 64-hex Asset ID and canonicalizes uppercase to lowercase with warning", () => {
      const res = validateAssetId(VALID_ID_UPPER);
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.canonical).toBe(VALID_ID_LOWER);
        expect(res.value.isCanonicalLowercase).toBe(false);
        expect(res.warnings.some((w) => w.code === "NON_CANONICAL_CASE")).toBe(true);
      }
    });

    it("rejects short, long, or non-hex Asset IDs", () => {
      expect(validateAssetId("abcd").ok).toBe(false);
      expect(validateAssetId(`${VALID_ID_LOWER}00`).ok).toBe(false);
      expect(validateAssetId("z".repeat(64)).ok).toBe(false);
    });
  });

  describe("SPEC control example: tiny supply percentage", () => {
    it("formats current=12,000,000 / max=1,000,000,000,000,000 as 0.0000012%, NOT 0.00%", () => {
      expect(formatExactSupplyRatioPercent(12_000_000n, 1_000_000_000_000_000n)).toBe(
        "0.0000012%",
      );

      const json = JSON.stringify({
        ticker: "TEST",
        full_name: "Tiny Ratio Token",
        decimal_point: 4,
        current_supply: 12000000,
        total_max_supply: 1000000000000000,
      });
      const res = inspectAssetDescriptorJson(json);
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.supplyRatioPercent).toBe("0.0000012%");
        expect(res.value.supplyRatioStatus).toBe("ok");
      }
    });
  });

  describe("Descriptor shapes, lossless uint64, anomalies & XSS inertness", () => {
    it("parses full get_asset_info JSON-RPC response with uint64 max supply losslessly", () => {
      const raw = `{
        "id": "0",
        "jsonrpc": "2.0",
        "result": {
          "status": "OK",
          "asset_descriptor": {
            "total_max_supply": ${UINT64_MAX_STR},
            "current_supply": 500000000000000000,
            "decimal_point": 12,
            "ticker": "ZABC",
            "full_name": "Zano wrapped ABC",
            "meta_info": "<script>alert('xss')</script>",
            "owner": "f74bb56a5b4fa562e679ccaadd697463498a66de4f1760b2cd40f11c3a00a7a8",
            "hidden_supply": false
          }
        }
      }`;

      const res = inspectAssetDescriptorJson(raw);
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.sourceShape).toBe("rpc-response");
        expect(res.value.rpcStatus).toBe("OK");
        expect(res.value.maxSupplyAtomic).toBe(UINT64_MAX_STR);
        expect(res.value.maxSupplyHuman).toBe("18446744.073709551615");
        expect(res.value.currentSupplyHuman).toBe("500000");
        expect(res.value.minUnit).toBe("0.000000000001");
        // XSS payload preserved strictly as inert string
        expect(res.value.metaInfo).toBe("<script>alert('xss')</script>");
      }
    });

    it("handles max=0 as ratio unavailable and never replaces missing fields with zero", () => {
      const res = inspectAssetDescriptorJson(
        '{"ticker":"ZERO","total_max_supply":0,"current_supply":0}',
      );
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.supplyRatioStatus).toBe("unavailable-zero-max");
        expect(res.value.supplyRatioPercent).toBeNull();
        expect(res.value.decimalPoint).toBeNull();
        expect(res.value.currentSupplyHuman).toBeNull();
      }
    });

    it("reports current > max as an anomaly without altering values", () => {
      const res = inspectAssetDescriptorJson(
        '{"ticker":"ANOM","decimal_point":4,"current_supply":20000,"total_max_supply":10000}',
      );
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.supplyRatioStatus).toBe("anomaly-exceeds-max");
        expect(res.value.supplyRatioPercent).toBe("200%");
        expect(res.warnings.some((w) => w.code === "SUPPLY_ANOMALY_EXCEEDS_MAX")).toBe(
          true,
        );
      }
    });

    it("warns when hidden_supply is true", () => {
      const res = inspectAssetDescriptorJson(
        '{"ticker":"HID","decimal_point":4,"hidden_supply":true,"current_supply":0,"total_max_supply":0}',
      );
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.hiddenSupply).toBe(true);
        expect(res.warnings.some((w) => w.code === "HIDDEN_SUPPLY_FLAG")).toBe(true);
      }
    });

    it("rejects Zano Asset Studio draft JSON", () => {
      const res = inspectAssetDescriptorJson('{"draftVersion":1,"allocations":[]}');
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errors[0]?.code).toBe("STUDIO_DRAFT_NOT_SUPPORTED");
      }
    });
  });
});
