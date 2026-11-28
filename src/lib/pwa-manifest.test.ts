import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const manifest = JSON.parse(readFileSync(resolve("public/manifest.webmanifest"), "utf8")) as {
  start_url: string;
  scope: string;
  icons: { src: string; sizes: string; purpose: string }[];
};

describe("Installation indépendante du proxy Lovable", () => {
  it("ouvre l’accueil public dans le même domaine", () => {
    expect(manifest.start_url).toBe("/");
    expect(manifest.scope).toBe("/");
  });

  it.each([
    ["/icons/logo-app-192.png", 192],
    ["/icons/logo-app-512.png", 512],
    ["/icons/logo-app-maskable-512.png", 512],
  ] as const)("fournit l’icône PNG locale %s aux dimensions attendues", (src, size) => {
    const icon = manifest.icons.find((entry) => entry.src === src);
    expect(icon?.sizes).toBe(`${size}x${size}`);
    const png = readFileSync(resolve("public", src.slice(1)));
    expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    expect(png.readUInt32BE(16)).toBe(size);
    expect(png.readUInt32BE(20)).toBe(size);
  });
});