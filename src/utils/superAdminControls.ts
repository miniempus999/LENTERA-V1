export type ApprovalStatus = "pending" | "approved" | "rejected";
export type ApprovalKind = "google" | "local";
export type BroadcastTone = "info" | "warning" | "success";

export interface AccountApprovalItem {
  key: string; // "google:email" or "local:username"
  kind: ApprovalKind;
  identifier: string;
  nama: string;
  role: "guru" | "kepsek" | "admin_sekolah";
  schoolId: string;
  schoolName: string;
  requestedBy: string;
  requestedAt: string;
  status: ApprovalStatus;
  decidedBy?: string;
  decidedAt?: string;
}

export interface MaintenanceState {
  enabled: boolean;
  message: string;
  updatedAt: string;
  updatedBy: string;
}

export interface BroadcastState {
  enabled: boolean;
  title: string;
  message: string;
  tone: BroadcastTone;
  updatedAt: string;
  updatedBy: string;
}

export interface PublicSystemStatus {
  requireSuperAdminApproval: boolean;
  maintenanceMode: MaintenanceState;
  broadcast: BroadcastState;
}

export interface GlobalSystemControls {
  id: "global";
  requireSuperAdminApproval: boolean;
  frozenSchools: string[];
  frozenAccounts: string[];
  forceLogoutAtByAccount: Record<string, string>;
  forceLogoutAtBySchool: Record<string, string>;
  maintenanceMode: MaintenanceState;
  broadcast: BroadcastState;
  approvals: AccountApprovalItem[];
  updatedAt: string;
}

export const DEFAULT_PUBLIC_SYSTEM_STATUS: PublicSystemStatus = {
  requireSuperAdminApproval: true,
  maintenanceMode: {
    enabled: false,
    message: "Sistem sedang dalam pemeliharaan sebentar oleh SuperAdmin. Silakan coba kembali beberapa menit lagi.",
    updatedAt: "",
    updatedBy: "",
  },
  broadcast: {
    enabled: false,
    title: "",
    message: "",
    tone: "info",
    updatedAt: "",
    updatedBy: "",
  },
};

export const FORCE_LOGOUT_ERROR_CODES = new Set([
  "ACCOUNT_FROZEN",
  "SCHOOL_FROZEN",
  "FORCE_LOGOUT",
  "PENDING_APPROVAL",
  "REJECTED_APPROVAL",
  "MAINTENANCE_MODE",
]);

export function makeControlAccountKey(kind: ApprovalKind, identifier: string): string {
  return `${kind}:${identifier.trim().toLowerCase()}`;
}

export async function fetchPublicSystemStatus(): Promise<PublicSystemStatus | null> {
  try {
    const res = await fetch("/api/system/status", { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.ok) return null;
    return {
      requireSuperAdminApproval: Boolean(data.requireSuperAdminApproval),
      maintenanceMode: {
        enabled: Boolean(data.maintenanceMode?.enabled),
        message: String(data.maintenanceMode?.message || ""),
        updatedAt: String(data.maintenanceMode?.updatedAt || ""),
        updatedBy: String(data.maintenanceMode?.updatedBy || ""),
      },
      broadcast: {
        enabled: Boolean(data.broadcast?.enabled),
        title: String(data.broadcast?.title || ""),
        message: String(data.broadcast?.message || ""),
        tone:
          data.broadcast?.tone === "warning" || data.broadcast?.tone === "success"
            ? data.broadcast.tone
            : "info",
        updatedAt: String(data.broadcast?.updatedAt || ""),
        updatedBy: String(data.broadcast?.updatedBy || ""),
      },
    };
  } catch {
    return null;
  }
}

export async function fetchSuperAdminControls(token: string): Promise<GlobalSystemControls> {
  const res = await fetch("/api/admin/controls", {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok || !data?.controls) {
    throw new Error(data?.error || "Gagal memuat panel kontrol SuperAdmin.");
  }
  return data.controls as GlobalSystemControls;
}

export async function updateSuperAdminPolicy(
  token: string,
  requireSuperAdminApproval: boolean
): Promise<GlobalSystemControls> {
  const res = await fetch("/api/admin/controls/policy", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ requireSuperAdminApproval }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || "Gagal memperbarui kebijakan ACC.");
  }
  return data.controls as GlobalSystemControls;
}

export async function updateMaintenanceMode(
  token: string,
  payload: { enabled: boolean; message: string }
): Promise<GlobalSystemControls> {
  const res = await fetch("/api/admin/controls/maintenance", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || "Gagal memperbarui mode maintenance.");
  }
  return data.controls as GlobalSystemControls;
}

export async function updateBroadcastMessage(
  token: string,
  payload: { enabled: boolean; title: string; message: string; tone: BroadcastTone }
): Promise<GlobalSystemControls> {
  const res = await fetch("/api/admin/controls/broadcast", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || "Gagal memperbarui pengumuman global.");
  }
  return data.controls as GlobalSystemControls;
}

export async function toggleFreezeSchool(
  token: string,
  schoolId: string,
  frozen: boolean
): Promise<{ message: string; controls: GlobalSystemControls }> {
  const res = await fetch("/api/admin/controls/freeze-school", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ schoolId, frozen }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || "Gagal mengubah status kunci sekolah.");
  }
  return { message: String(data.message || "Status sekolah diperbarui."), controls: data.controls };
}

export async function toggleFreezeAccount(
  token: string,
  accountKey: string,
  frozen: boolean
): Promise<{ message: string; controls: GlobalSystemControls }> {
  const res = await fetch("/api/admin/controls/freeze-account", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ accountKey, frozen }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || "Gagal mengubah status bekukan akun.");
  }
  return { message: String(data.message || "Status akun diperbarui."), controls: data.controls };
}

export async function kickAccountSession(
  token: string,
  accountKey: string
): Promise<{ message: string; controls: GlobalSystemControls }> {
  const res = await fetch("/api/admin/controls/kick", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ accountKey }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || "Gagal memaksa logout akun.");
  }
  return { message: String(data.message || "Sesi akun diputus."), controls: data.controls };
}

export async function submitApprovalRequest(
  token: string,
  payload: {
    kind: ApprovalKind;
    identifier: string;
    nama: string;
    role: "guru" | "kepsek" | "admin_sekolah";
    schoolId: string;
    schoolName: string;
  }
): Promise<AccountApprovalItem> {
  const res = await fetch("/api/admin/approvals/submit", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok || !data?.item) {
    throw new Error(data?.error || "Gagal mengirim pengajuan ACC ke SuperAdmin.");
  }
  return data.item as AccountApprovalItem;
}

export async function decideApprovalRequest(
  token: string,
  key: string,
  decision: "approved" | "rejected"
): Promise<{ message: string; item: AccountApprovalItem; controls: GlobalSystemControls }> {
  const res = await fetch("/api/admin/approvals/decide", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ key, decision }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok || !data?.item) {
    throw new Error(data?.error || "Gagal memproses keputusan ACC.");
  }
  return {
    message: String(data.message || "Keputusan tersimpan."),
    item: data.item as AccountApprovalItem,
    controls: data.controls as GlobalSystemControls,
  };
}
