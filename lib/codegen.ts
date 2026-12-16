import type { BuiltRpcRequest } from "./rpc-templates";

export interface GeneratedCodeExamples {
  notice: string;
  curl: string;
  powershell: string;
  typescript: string;
  python: string;
}

/**
 * Safely wraps any string in POSIX single quotes so shell metacharacters
 * ($, `, ", \, ;, |, &) remain inert data.
 */
export function quotePosixSingle(value: string): string {
  return `'${value.replace(/'/g, "'\\''")}'`;
}

/**
 * Safely wraps any string in PowerShell single quotes (doubling single quotes).
 */
export function quotePowerShellSingle(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

export function generateCodeExamples(req: BuiltRpcRequest): GeneratedCodeExamples {
  const notice = "Read-only example — Not executed by DevTools";

  const curl = [
    `# ${notice}`,
    `# Target: local Zano daemon (${req.pinnedRelease.repo} v${req.pinnedRelease.tag})`,
    `curl --silent --show-error --fail \\`,
    `  --request POST \\`,
    `  --header 'Content-Type: application/json' \\`,
    `  --data-raw ${quotePosixSingle(req.bodyCompact)} \\`,
    `  ${quotePosixSingle(req.endpoint)}`,
  ].join("\n");

  const powershell = [
    `# ${notice}`,
    `# Target: local Zano daemon (${req.pinnedRelease.repo} v${req.pinnedRelease.tag})`,
    `$endpoint = ${quotePowerShellSingle(req.endpoint)}`,
    `$body = ${quotePowerShellSingle(req.bodyCompact)}`,
    `$response = Invoke-WebRequest -Method Post -Uri $endpoint -ContentType 'application/json' -Body $body`,
    `# Keep raw text so large uint64 values are not rounded by ConvertFrom-Json`,
    `$response.Content`,
  ].join("\n");

  const typescript = [
    `// ${notice}`,
    `// Target: local Zano daemon (${req.pinnedRelease.repo} v${req.pinnedRelease.tag})`,
    `// Uses lossless-json instead of response.json() to preserve exact uint64 amounts.`,
    `import { parse as parseLossless } from "lossless-json";`,
    ``,
    `const endpoint = ${JSON.stringify(req.endpoint)};`,
    `const body = ${JSON.stringify(req.bodyCompact)};`,
    ``,
    `async function callZanoDaemon(): Promise<void> {`,
    `  const response = await fetch(endpoint, {`,
    `    method: "POST",`,
    `    headers: { "Content-Type": "application/json" },`,
    `    body,`,
    `  });`,
    ``,
    `  if (!response.ok) {`,
    `    throw new Error(\`HTTP \${response.status} \${response.statusText}\`);`,
    `  }`,
    ``,
    `  // Read raw response text first; do NOT call response.json() on financial uint64 values.`,
    `  const rawText = await response.text();`,
    `  const parsed = parseLossless(rawText);`,
    `  console.log(parsed);`,
    `}`,
    ``,
    `void callZanoDaemon();`,
  ].join("\n");

  const python = [
    `# ${notice}`,
    `# Target: local Zano daemon (${req.pinnedRelease.repo} v${req.pinnedRelease.tag})`,
    `# Python int has arbitrary precision; Decimal preserves any fractional fields.`,
    `from decimal import Decimal`,
    `import json`,
    `import requests`,
    ``,
    `ENDPOINT = ${JSON.stringify(req.endpoint)}`,
    `RAW_BODY = ${JSON.stringify(req.bodyCompact)}`,
    ``,
    `response = requests.post(`,
    `    ENDPOINT,`,
    `    data=RAW_BODY.encode("utf-8"),`,
    `    headers={"Content-Type": "application/json"},`,
    `    timeout=15,`,
    `)`,
    `response.raise_for_status()`,
    ``,
    `data = json.loads(response.text, parse_float=Decimal)`,
    `print(data)`,
  ].join("\n");

  return {
    notice,
    curl,
    powershell,
    typescript,
    python,
  };
}
