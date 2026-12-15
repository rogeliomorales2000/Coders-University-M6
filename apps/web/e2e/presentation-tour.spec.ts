import { test } from "@playwright/test";
import * as fs from "node:fs";
import * as path from "node:path";

test("presentation tour screenshots", async ({ page }) => {
  test.setTimeout(180000);
  const outDir = path.join(process.cwd(), "e2e", "presentation-output");
  fs.mkdirSync(outDir, { recursive: true });

  // Agents list
  await page.goto("/agents");
  await page.waitForTimeout(6000);
  await page.screenshot({
    path: path.join(outDir, "01-agents-list.png"),
    fullPage: true,
  });

  // Agents 3D
  await page.goto("/agents/3d");
  await page.waitForTimeout(3000);
  const canvas = page.locator("canvas").first();
  if (await canvas.count()) {
    const box = await canvas.boundingBox();
    if (box) {
      const cx = box.x + box.width / 2;
      const cy = box.y + box.height / 2;
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      // simulate orbit drag
      for (let i = 0; i < 6; i++) {
        await page.mouse.move(
          cx + 80 * Math.cos(i * 0.5),
          cy + 30 * Math.sin(i * 0.5),
          { steps: 10 },
        );
        await page.waitForTimeout(400);
      }
      await page.mouse.up();
    }
  }
  await page.waitForTimeout(4000);
  await page.screenshot({
    path: path.join(outDir, "02-agents-3d.png"),
    fullPage: true,
  });

  // MCP
  await page.goto("/mcp");
  await page.waitForTimeout(6000);
  await page.screenshot({
    path: path.join(outDir, "03-mcp.png"),
    fullPage: true,
  });

  // RAG
  await page.goto("/rag");
  await page.waitForTimeout(6000);
  await page.screenshot({
    path: path.join(outDir, "04-rag.png"),
    fullPage: true,
  });

  // API Keys
  await page.goto("/api-keys");
  await page.waitForTimeout(6000);
  await page.screenshot({
    path: path.join(outDir, "05-api-keys.png"),
    fullPage: true,
  });
});
