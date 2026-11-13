import { expect, test } from "@playwright/test";

const triageId = "0a000000-0000-4000-8000-000000000001";

test.describe("Layout estreito", () => {
  test.use({ viewport: { width: 360, height: 800 } });

  test("não cria scroll horizontal nas telas principais", async ({ page }) => {
    test.skip(
      test.info().project.name !== "mobile",
      "Layout estreito coberto no projeto mobile.",
    );

    for (const { path, heading } of [
      { path: "/agents", heading: "Agentes" },
      { path: "/agents/new", heading: "Novo agente" },
      { path: `/agents/${triageId}`, heading: "Triagem de suporte" },
      {
        path: `/agents/${triageId}/configs/new`,
        heading: "Nova versão de configuração",
      },
    ]) {
      await page.goto(path);
      await expect(
        page.getByRole("heading", { name: heading, level: 1 }),
      ).toBeVisible();

      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(overflow, `scroll horizontal em ${path}`).toBeLessThanOrEqual(1);
    }
  });
});
