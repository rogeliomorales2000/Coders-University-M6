import { expect, test } from "@playwright/test";

test.describe("Chat global", () => {
  test.describe.configure({ timeout: 120_000 });

  test("abre pelo menu, roteia a mensagem e inicia nova conversa", async ({
    page,
  }) => {
    await page.goto("/agents");
    await expect(
      page.getByRole("heading", { name: "Agentes", level: 1 }),
    ).toBeVisible();

    if (test.info().project.name === "mobile") {
      await page
        .getByRole("button", { name: "Abrir menu de navegação" })
        .click();
    }

    await page.getByRole("link", { name: "Chat", exact: true }).click();
    await expect(page).toHaveURL(/\/chat$/);
    await expect(
      page.getByRole("heading", { name: /um canal/i }),
    ).toBeVisible();

    await page
      .getByLabel("Mensagem para o chat global")
      .fill("Preciso de ajuda com um chamado urgente");
    await page.getByRole("button", { name: "Enviar mensagem" }).click();

    await expect(page.getByText("Triagem de suporte")).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText(/Recebi sua mensagem:/)).toBeVisible({
      timeout: 15_000,
    });
    await expect(
      page.getByRole("button", { name: "Enviar mensagem" }),
    ).toBeVisible({ timeout: 15_000 });

    await page.getByRole("button", { name: "Nova conversa" }).click();
    await expect(
      page.getByRole("heading", { name: /um canal/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("log", { name: "Histórico do chat global" }),
    ).toHaveCount(0);
  });

  test("volta para agentes pelo único botão do topo", async ({ page }) => {
    await page.goto("/chat");
    await page.getByRole("link", { name: "Voltar para agentes" }).click();
    await expect(page).toHaveURL(/\/agents$/);
  });
});
