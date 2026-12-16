/** Minimal typings so route handlers can optionally import `cloudflare:workers` under vinext. */
declare module "cloudflare:workers" {
  interface KvNamespace {
    get(
      key: string,
      options?: { type?: "text" | "json" | "arrayBuffer" | "stream" },
    ): Promise<string | null>;
    put(
      key: string,
      value: string,
      options?: { expirationTtl?: number; expiration?: number },
    ): Promise<void>;
    delete(key: string): Promise<void>;
  }

  export const env: {
    VINEXT_KV_CACHE?: KvNamespace;
    [key: string]: unknown;
  };
}
