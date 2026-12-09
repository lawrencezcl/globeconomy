import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "globeconomy",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-11-30",
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: [
        "/*",
        "!/_next/static/*",
        "!/*/_next/static/*",
        "!/sitemap.xml",
        "!/robots.txt",
        "!/og-default.png",
        "!/apple-touch-icon.png",
        "!/site.webmanifest",
        "!/manifest.json",
        "!/data/*",
        "!/globe/*",
      ],
    },
    env: {
      ASSETS: bindings.assets(),
      IMAGES: bindings.images(),
      VINEXT_KV_CACHE: bindings.kv({
        id: "3453521450bd4ef597eaac638ee1973a",
      }),
    },
  }),
});
