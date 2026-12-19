import { expect, test } from "@playwright/test";
import { installApi } from "./api-fixture.js";

test("employee queue finds pending production beyond the first 100 records", async ({ page }) => {
  const state = await installApi(page, { role: "nhan_vien" });
  const row = state.resources.yeu_cau_san_xuat.find((item) => item.trang_thai === "dang_thuc_hien");
  state.resources.yeu_cau_san_xuat = Array.from({ length: 101 }, (_, index) => ({
    ...row,
    id: index + 1,
    ma_yeu_cau_san_xuat: `YCSX-202611-${String(index + 1).padStart(6, "0")}`,
    started_at: index < 100 ? "2026-11-21T10:00:00Z" : null,
  }));
  await page.goto("/nv");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody")).toContainText("YCSX-202611-000101");
  await expect(page.locator(".compact-row").first()).toContainText("Tồn thực tế");
});

test("receipts recover supplier names and clear supplier scope from URL and query", async ({ page }) => {
  let offline = true;
  const state = await installApi(page, {
    intercept: ({ path }) => offline && path === "nha_cung_cap" && { status: 503, json: {} },
  });
  await page.goto("/kho/phieu-nhap?ncc_id=1");
  await expect(page.getByRole("alert")).toContainText("Không tải được tên nhà cung cấp");
  await expect(page.locator("tbody")).toContainText("05/11/2026");
  offline = false;
  await page.getByRole("button", { name: "Thử lại" }).click();
  await expect(page.locator("tbody")).toContainText("Minh Phát");
  const params = () => state.calls.filter((call) => call.path === "phieu_nhap").at(-1).params;
  expect(params().ncc_id).toBe("1");
  await page.getByRole("button", { name: "Xóa lọc" }).click();
  await expect(page).toHaveURL(/\/kho\/phieu-nhap$/);
  await expect.poll(() => params().ncc_id).toBeUndefined();
  await expect(page.getByRole("button", { name: "Bỏ lọc nhà cung cấp" })).toHaveCount(0);
});

test("report flags changed filters and discards results on reset", async ({ page }) => {
  await installApi(page);
  await page.goto("/kho/thong-ke");
  await page.getByRole("button", { name: "Xem báo cáo" }).click();
  await expect(page.locator("table")).toBeVisible();
  await page.locator('input[name="nam"]').fill("2024");
  await expect(page.getByText(/Bộ lọc đã thay đổi/)).toBeVisible();
  await page.getByRole("button", { name: "Xóa lọc" }).click();
  await expect(page.locator("table")).toHaveCount(0);
  await expect(page.getByText(/Bộ lọc đã thay đổi/)).toHaveCount(0);
});

test("mobile material cards fit all three balances without horizontal scrolling", async ({ page }) => {
  await installApi(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/kho/mat-hang");
  const product = page.locator("tbody tr").filter({ hasText: "CITY-01" });
  await expect(product.locator("td.numeric").first()).toContainText("18");
  await expect(product.locator('[data-label="Đang giữ"]')).toHaveText("6");
  await expect(product.locator('[data-label="Còn dùng"]')).toHaveText("12");
  expect(await page.locator(".table-scroll").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});
