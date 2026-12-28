import { expect, test } from "@playwright/test";

test.describe("ResultPulse Web E2E", () => {
  test("Landing page renders hero, architecture, and StormForge footer", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Your Results\./i })).toBeVisible();
    await expect(page.getByText(/StormForge Technologies/i)).toBeVisible();
    await expect(page.getByRole("link", { name: /Register Now/i })).toBeVisible();
  });

  test("Registration page validates required fields and consent", async ({ page }) => {
    await page.goto("/register");
    await expect(page.getByRole("heading", { name: "Student Registration" })).toBeVisible();
    await page.getByRole("button", { name: /Continue to Activation/i }).click();
    await expect(page.getByText(/Full name is required/i)).toBeVisible();
    await expect(page.getByText(/Explicit monitoring consent is required/i)).toBeVisible();
  });

  test("Activation page displays READY TO AUTOMATE primary button", async ({ page }) => {
    await page.goto("/activate");
    await expect(page.getByText("Your ResultPulse automation is ready.")).toBeVisible();
    await expect(page.getByRole("button", { name: "READY TO AUTOMATE" })).toBeVisible();
  });

  test("Login page renders sign-in form", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: /Sign In to ResultPulse/i })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign In" })).toBeVisible();
  });
});
