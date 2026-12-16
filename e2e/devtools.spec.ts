import { expect, test } from "@playwright/test";

test.describe("Zano DevTools — End-to-End Verification", () => {
  test("navigates all 6 routes with zero external network requests", async ({ page }) => {
    const externalRequests: string[] = [];
    page.on("request", (req) => {
      const url = req.url();
      if (
        !url.startsWith("http://127.0.0.1:") &&
        !url.startsWith("http://localhost:") &&
        !url.startsWith("data:")
      ) {
        externalRequests.push(url);
      }
    });

    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Atomic Unit Converter" }),
    ).toBeVisible();

    await page.getByRole("link", { name: "Precision" }).click();
    await expect(
      page.getByRole("heading", { name: "Precision Inspector" }),
    ).toBeVisible();

    await page.getByRole("link", { name: "JSON" }).click();
    await expect(
      page.getByRole("heading", { name: "Lossless JSON Inspector" }),
    ).toBeVisible();

    await page.getByRole("link", { name: "Assets" }).click();
    await expect(page.getByRole("heading", { name: "Asset Inspector" })).toBeVisible();

    await page.getByRole("link", { name: "RPC", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "RPC Request Builder & Code Examples" }),
    ).toBeVisible();

    await page.getByRole("link", { name: "About" }).click();
    await expect(
      page.getByRole("heading", { name: "About Zano DevTools" }),
    ).toBeVisible();

    expect(externalRequests).toEqual([]);
  });

  test("Atomic Unit Converter: SPEC control examples", async ({ page }) => {
    await page.goto("/units/");
    await page.getByRole("button", { name: "Load example" }).click();
    await expect(page.getByTestId("units-primary-output")).toHaveText("12500000000000");

    await page.getByRole("button", { name: "Atomic → Human" }).click();
    await page.getByLabel(/Atomic amount/i).fill("18446744073709551615");
    await expect(page.getByTestId("units-primary-output")).toHaveText(
      "18446744.073709551615",
    );
  });

  test("Precision Inspector: 9007199254740993 vs 9007199254740992", async ({ page }) => {
    await page.goto("/precision/");
    await page.getByRole("button", { name: "Load example" }).click();
    await expect(page.getByTestId("precision-represented")).toHaveText(
      "9007199254740992",
    );
    await expect(page.getByTestId("precision-error")).toHaveText("1");
    await expect(page.getByTestId("precision-safe")).toContainText("false");

    await page.getByLabel(/Exact base-10 integer/i).fill("9007199254740992");
    await expect(page.getByTestId("precision-exact-rep")).toContainText("true");
    await expect(page.getByTestId("precision-safe")).toContainText("false");
  });

  test("JSON Inspector: preserves uint64 max and flags escaped duplicate key", async ({
    page,
  }) => {
    await page.goto("/json/");
    await page.getByRole("button", { name: "Load example" }).click();
    await expect(page.getByTestId("json-unsafe-count")).toHaveText("1");
    await expect(page.getByTestId("json-dup-count")).toHaveText("1");
    await expect(page.getByTestId("json-formatted-output")).toContainText(
      "18446744073709551615",
    );
  });

  test("Asset Inspector: exact 0.0000012% ratio and canonical lowercase ID", async ({
    page,
  }) => {
    await page.goto("/assets/");
    await page.getByRole("button", { name: "Load example" }).click();
    await expect(page.getByTestId("asset-canonical-id")).toHaveText(
      "86143388bd056a8f0bab669f78f14873fac8e2dd8d57898cdb725a2d5e2e4f8f",
    );
    await expect(page.getByTestId("asset-supply-ratio")).toHaveText("0.0000012%");
  });

  test("RPC Request Builder: read-only examples with lossless TypeScript and no Send button", async ({
    page,
  }) => {
    await page.goto("/rpc/");
    await expect(page.getByText(/Read-only example/i).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /send|execute/i })).toHaveCount(0);

    await page.getByRole("tab", { name: "TypeScript" }).click();
    await expect(page.getByTestId("rpc-code-output")).toContainText("parseLossless");
    await expect(page.getByTestId("rpc-code-output")).toContainText("response.text()");
  });

  test("Theme switcher and mobile viewport (375x812)", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");

    await page.getByRole("button", { name: "Dark" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    await page.getByRole("button", { name: "Light" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });
});
