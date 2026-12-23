import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";

const REPO_ROOT = resolve(import.meta.dirname, "../../..");
const PDF_FIXTURE_PATH = resolve(REPO_ROOT, "compiler/fixtures/document.pdf");
const EXPECTED_PDF = existsSync(PDF_FIXTURE_PATH) ? readFileSync(PDF_FIXTURE_PATH) : null;
const EXPECTED_TEX = readFileSync(resolve(REPO_ROOT, "pipeline/fixtures/document.tex"), "utf-8");

test("skeleton flow: send text, receive attachment, open and download PDF and tex", async ({
  page,
}) => {
  await page.goto("/");

  const textbox = page.getByRole("textbox", { name: "Scrivi un messaggio" });
  const log = page.getByRole("log");

  await expect(textbox).toBeEnabled({ timeout: 15_000 });
  await expect(log).toContainText("latex-assistant v0.1");

  await textbox.fill("ciao");
  await page.getByRole("button", { name: "invia" }).click();

  await expect(log).toContainText("ciao");
  await expect(log).toContainText("ecco il tuo documento:");
  await expect(log).toContainText("documento.pdf");

  const openLink = page.getByRole("link", { name: "apri" });
  const downloadPdfLink = page.getByRole("link", { name: "scarica PDF" });
  const downloadTexLink = page.getByRole("link", { name: "scarica .tex" });

  await expect(openLink).toBeVisible();
  await expect(downloadPdfLink).toBeVisible();
  await expect(downloadTexLink).toBeVisible();

  const openHref = await openLink.getAttribute("href");
  expect(openHref).toMatch(/^\/api\/jobs\/[^/]+\/pdf$/);
  const [popup, pdfResponse] = await Promise.all([
    page.waitForEvent("popup"),
    page.context().waitForEvent("response", (res) => res.url().endsWith(openHref as string)),
    openLink.click(),
  ]);
  expect(pdfResponse.status()).toBe(200);
  expect(pdfResponse.headers()["content-type"]).toContain("application/pdf");
  await popup.close();

  const [pdfDownload] = await Promise.all([
    page.waitForEvent("download"),
    downloadPdfLink.click(),
  ]);
  expect(pdfDownload.suggestedFilename()).toBe("documento.pdf");
  const pdfPath = await pdfDownload.path();
  expect(pdfPath).not.toBeNull();
  const pdfBytes = readFileSync(pdfPath as string);
  if (EXPECTED_PDF !== null) {
    expect(Buffer.compare(pdfBytes, EXPECTED_PDF)).toBe(0);
  } else {
    expect(pdfBytes.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(pdfBytes.length).toBeGreaterThan(100);
  }

  const [texDownload] = await Promise.all([
    page.waitForEvent("download"),
    downloadTexLink.click(),
  ]);
  expect(texDownload.suggestedFilename()).toBe("documento.tex");
  const texPath = await texDownload.path();
  expect(texPath).not.toBeNull();
  expect(readFileSync(texPath as string, "utf-8")).toBe(EXPECTED_TEX);
});
