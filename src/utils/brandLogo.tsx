import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export const DEFAULT_BRAND_LOGO_URL = "/assets/aistudio/logo-lentera-persegi-ukir_82680b5e.png";
export const MAX_BRAND_LOGO_BYTES = 2 * 1024 * 1024;
export const ALLOWED_BRAND_LOGO_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

export interface BrandLogoState {
  logoUrl: string;
  hasCustomLogo: boolean;
  updatedAt: string;
  updatedBy: string;
  loading: boolean;
  refreshLogo: () => Promise<void>;
  uploadLogo: (authToken: string, file: File) => Promise<string>;
  resetLogo: (authToken: string) => Promise<string>;
}

/**
 * Only permit same-origin bundled asset paths or our dedicated logo image route.
 */
export function safeBrandLogoUrl(raw: unknown): string {
  if (typeof raw !== "string") return DEFAULT_BRAND_LOGO_URL;
  const trimmed = raw.trim();
  if (trimmed === DEFAULT_BRAND_LOGO_URL) return DEFAULT_BRAND_LOGO_URL;
  if (/^\/api\/brand\/logo\/image(\?v=\d{1,16})?$/.test(trimmed)) {
    return trimmed;
  }
  return DEFAULT_BRAND_LOGO_URL;
}

function syncFaviconLinks(href: string): void {
  if (typeof document === "undefined") return;
  const safeHref = safeBrandLogoUrl(href);
  const ensureLink = (rel: string) => {
    let el = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
    if (!el) {
      el = document.createElement("link");
      el.rel = rel;
      document.head.appendChild(el);
    }
    el.href = safeHref;
    if (safeHref === DEFAULT_BRAND_LOGO_URL) {
      el.type = "image/png";
    } else {
      el.removeAttribute("type");
    }
  };
  ensureLink("icon");
  ensureLink("apple-touch-icon");
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Gagal membaca file gambar."));
    };
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.readAsDataURL(file);
  });
}

const BrandLogoContext = createContext<BrandLogoState>({
  logoUrl: DEFAULT_BRAND_LOGO_URL,
  hasCustomLogo: false,
  updatedAt: "",
  updatedBy: "",
  loading: false,
  refreshLogo: async () => {},
  uploadLogo: async () => "Logo berhasil diperbarui.",
  resetLogo: async () => "Logo dikembalikan ke bawaan.",
});

export const BrandLogoProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [logoUrl, setLogoUrl] = useState<string>(DEFAULT_BRAND_LOGO_URL);
  const [hasCustomLogo, setHasCustomLogo] = useState(false);
  const [updatedAt, setUpdatedAt] = useState("");
  const [updatedBy, setUpdatedBy] = useState("");
  const [loading, setLoading] = useState(true);

  const applyMeta = useCallback(
    (meta: { logoUrl?: unknown; hasCustomLogo?: unknown; updatedAt?: unknown; updatedBy?: unknown }) => {
      const nextUrl = safeBrandLogoUrl(meta.logoUrl);
      const custom = Boolean(meta.hasCustomLogo) && nextUrl !== DEFAULT_BRAND_LOGO_URL;
      setLogoUrl(nextUrl);
      setHasCustomLogo(custom);
      setUpdatedAt(typeof meta.updatedAt === "string" ? meta.updatedAt : "");
      setUpdatedBy(typeof meta.updatedBy === "string" ? meta.updatedBy : "");
      syncFaviconLinks(nextUrl);
    },
    []
  );

  const refreshLogo = useCallback(async () => {
    try {
      const res = await fetch("/api/brand/logo", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.ok) {
        applyMeta(data);
      }
    } catch {
      // Keep default logo quietly if server metadata cannot be fetched
    } finally {
      setLoading(false);
    }
  }, [applyMeta]);

  useEffect(() => {
    syncFaviconLinks(DEFAULT_BRAND_LOGO_URL);
    void refreshLogo();
  }, [refreshLogo]);

  const uploadLogo = useCallback(
    async (authToken: string, file: File): Promise<string> => {
      if (!ALLOWED_BRAND_LOGO_MIMES.has(file.type)) {
        throw new Error("Format file tidak didukung. Gunakan gambar PNG, JPG, atau WebP.");
      }
      if (file.size <= 0 || file.size > MAX_BRAND_LOGO_BYTES) {
        throw new Error("Ukuran file logo maksimal 2 MB.");
      }
      const dataUrl = await readFileAsDataUrl(file);
      const res = await fetch("/api/admin/brand/logo", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ dataUrl }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Gagal mengunggah logo aplikasi.");
      }
      applyMeta(data);
      return typeof data.message === "string" ? data.message : "Logo aplikasi berhasil diperbarui.";
    },
    [applyMeta]
  );

  const resetLogo = useCallback(
    async (authToken: string): Promise<string> => {
      const res = await fetch("/api/admin/brand/logo", {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Gagal mengembalikan logo bawaan.");
      }
      applyMeta(data);
      return typeof data.message === "string"
        ? data.message
        : "Logo dikembalikan ke logo bawaan.";
    },
    [applyMeta]
  );

  return (
    <BrandLogoContext.Provider
      value={{
        logoUrl,
        hasCustomLogo,
        updatedAt,
        updatedBy,
        loading,
        refreshLogo,
        uploadLogo,
        resetLogo,
      }}
    >
      {children}
    </BrandLogoContext.Provider>
  );
};

export function useBrandLogo(): BrandLogoState {
  return useContext(BrandLogoContext);
}
