import { expect, test } from "@playwright/test";

test.describe("Console de agentes", () => {
  test("fluxo completo de criação, versionamento, edição e exclusão", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    page.on("dialog", (dialog) => dialog.accept());

    const stamp = Date.now().toString(36);
    const createdName = `Smoke ${stamp}`;
    const editedName = `Smoke editado ${stamp}`;
    const copyName = `Smoke cópia ${stamp}`;
    const originalModel = "smoke-model";
    const newModel = "smoke-model-v2";

    await page.goto("/agents");
    await expect(
      page.getByRole("heading", { name: "Agentes", level: 1 }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Triagem de suporte" }),
    ).toBeVisible();

    await page.getByRole("link", { name: "Novo agente" }).click();
    await expect(
      page.getByRole("heading", { name: "Novo agente", level: 1 }),
    ).toBeVisible();

    await page.getByLabel("Nome").fill(createdName);
    await page
      .getByLabel("Instruções")
      .fill("Executar o fluxo de fumaça de ponta a ponta.");
    await page.getByRole("switch", { name: "Incluir" }).click();
    await page.getByLabel("Modelo").fill(originalModel);
    await page.getByRole("button", { name: "Criar agente" }).click();

    await expect(page).toHaveURL(/\/agents\/[0-9a-f-]{36}$/);
    await expect(
      page.getByRole("heading", { name: createdName, level: 1 }),
    ).toBeVisible();
    await expect(page.getByText(originalModel).first()).toBeVisible();

    await page.getByRole("link", { name: "Nova versão" }).first().click();
    await expect(page).toHaveURL(/\/configs\/new$/);
    await expect(
      page.getByText(/A versão v1 permanece no histórico/),
    ).toBeVisible();

    await page.getByLabel("Modelo").fill(newModel);
    await page.getByLabel("Temperatura").fill("0,5");
    await page.getByRole("button", { name: "Criar versão 2" }).click();

    await expect(page).toHaveURL(/\/agents\/[0-9a-f-]{36}\?tab=configuracao$/);
    await expect(page.getByText(newModel).first()).toBeVisible();

    await page.getByRole("tab", { name: "Histórico" }).click();
    await expect(page.getByText("Versão 2", { exact: true })).toBeVisible();
    await expect(page.getByText("Versão 1", { exact: true })).toBeVisible();

    const firstVersion = page
      .locator("li")
      .filter({ hasText: "Versão 1" })
      .filter({ hasNotText: "Versão 1 de" });
    await firstVersion
      .getByRole("button", { name: "Ativar", exact: true })
      .click();
    await page.getByRole("button", { name: "Ativar versão 1" }).click();
    await expect(
      firstVersion.getByText("Ativa", { exact: true }),
    ).toBeVisible();

    await page
      .getByRole("link", { name: "Editar", exact: true })
      .first()
      .click();
    await expect(
      page.getByRole("heading", { name: "Editar agente", level: 1 }),
    ).toBeVisible();
    await page.getByLabel("Nome").fill(editedName);
    await page.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(page).toHaveURL(/\/agents\/[0-9a-f-]{36}$/);
    await expect(
      page.getByRole("heading", { name: editedName, level: 1 }),
    ).toBeVisible();

    const actionsButton = page.getByRole("button", {
      name: `Ações de ${editedName}`,
    });
    await actionsButton.click();
    await page.getByRole("menuitem", { name: "Pausar agente" }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Pausar agente" })
      .click();
    await expect(
      page.getByText("Inativo", { exact: true }).first(),
    ).toBeVisible();

    await actionsButton.click();
    await page.getByRole("menuitem", { name: "Reativar agente" }).click();
    await expect(
      page.getByText("Ativo", { exact: true }).first(),
    ).toBeVisible();

    await actionsButton.click();
    await page.getByRole("menuitem", { name: "Duplicar agente" }).click();
    const duplicateDialog = page.getByRole("dialog");
    await expect(
      duplicateDialog.getByRole("heading", { name: "Duplicar agente" }),
    ).toBeVisible();
    await duplicateDialog.getByLabel("Nome da cópia").fill(copyName);
    await duplicateDialog
      .getByRole("button", { name: "Duplicar agente" })
      .click();

    await expect(page).toHaveURL(/\/agents\/[0-9a-f-]{36}$/);
    await expect(
      page.getByRole("heading", { name: copyName, level: 1 }),
    ).toBeVisible();

    await page.getByRole("button", { name: `Ações de ${copyName}` }).click();
    await page.getByRole("menuitem", { name: "Excluir agente" }).click();
    await page.getByRole("button", { name: "Excluir definitivamente" }).click();
    await expect(page).toHaveURL(/\/agents$/);
    await expect(page.getByText(copyName)).toHaveCount(0);

    await page.getByRole("link", { name: editedName }).click();
    await expect(
      page.getByRole("heading", { name: editedName, level: 1 }),
    ).toBeVisible();

    await actionsButton.click();
    await page.getByRole("menuitem", { name: "Excluir agente" }).click();
    await page.getByRole("button", { name: "Excluir definitivamente" }).click();
    await expect(page).toHaveURL(/\/agents$/);
    await expect(page.getByText(editedName)).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: "Triagem de suporte" }),
    ).toBeVisible();
  });
});
