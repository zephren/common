import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const pkg = JSON.parse(
  readFileSync(resolve(import.meta.dirname, "package.json"), "utf-8"),
) as {
  dependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
};

const externalPackages = [
  ...Object.keys(pkg.dependencies ?? {}),
  ...Object.keys(pkg.peerDependencies ?? {}),
];

const isExternal = (id: string): boolean => {
  if (id.startsWith("node:")) return true;
  return externalPackages.some(
    (dep) => id === dep || id.startsWith(`${dep}/`),
  );
};

export default defineConfig({
  plugins: [react()],
  build: {
    lib: {
      entry: {
        index: resolve(import.meta.dirname, "src/index.ts"),
        ui: resolve(import.meta.dirname, "src/components/ui/index.ts"),
        lib: resolve(import.meta.dirname, "src/lib/index.ts"),
        services: resolve(import.meta.dirname, "src/services/index.ts"),
        styles: resolve(import.meta.dirname, "src/styles/index.ts"),
      },
      formats: ["es"],
      cssFileName: "styles",
    },
    cssCodeSplit: false,
    sourcemap: true,
    emptyOutDir: true,
    rollupOptions: {
      external: isExternal,
    },
  },
});
