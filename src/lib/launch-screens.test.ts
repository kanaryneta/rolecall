import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { launchImages } from "@/lib/launch-screens";

it("has a picture in public/ for every iPhone screen, light and dark", () => {
  expect(launchImages.filter((i) => !existsSync(`public${i.url}`))).toEqual([]);
  expect(new Set(launchImages.map((i) => i.url)).size).toBe(launchImages.length);
});
