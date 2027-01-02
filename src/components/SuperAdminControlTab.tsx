import React, { useEffect, useState } from "react";
import {
  Check,
  Loader2,
  LockOpen,
  Megaphone,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Snowflake,
  Wrench,
  X,
} from "lucide-react";
import type {
  AccountApprovalItem,
  BroadcastTone,
  GlobalSystemControls,
} from "../utils/superAdminControls";

interface SuperAdminControlTabProps {
  controls: GlobalSystemControls | null;
  loading: boolean;
  onRefresh: () => Promise<void>;
  onDecideApproval: (item: AccountApprovalItem, decision: "approved" | "rejected") => Promise<void>;
  onTogglePolicy: (requireApproval: boolean) => Promise<void>;
  onSaveMaintenance: (enabled: boolean, message: string) => Promise<void>;
  onSaveBroadcast: (payload: {
    enabled: boolean;
    title: string;
    message: string;
    tone: BroadcastTone;
  }) => Promise<void>;
  onUnfreezeSchool: (schoolId: string) => Promise<void>;
  onUnfreezeAccount: (accountKey: string) => Promise<void>;
  schoolNameById: Map<string, string>;
}

function roleLabelShort(role: string): string {
  if (role === "admin_sekolah") return "Admin Sekolah";
  if (role === "kepsek") return "Kepala Sekolah";
  return "Guru";
}

function formatShortTime(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const SuperAdminControlTab: React.FC<SuperAdminControlTabProps> = ({
  controls,
  loading,
  onRefresh,
  onDecideApproval,
  onTogglePolicy,
  onSaveMaintenance,
  onSaveBroadcast,
  onUnfreezeSchool,
  onUnfreezeAccount,
  schoolNameById,
}) => {
  const [decidingKey, setDecidingKey] = useState<string | null>(null);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [savingMaintenance, setSavingMaintenance] = useState(false);
  const [savingBroadcast, setSavingBroadcast] = useState(false);
  const [unfreezingId, setUnfreezingId] = useState<string | null>(null);

  const [maintenanceMsg, setMaintenanceMsg] = useState("");
  const [broadcastTitle, setBroadcastTitle] = useState("");
  const [broadcastMsg, setBroadcastMsg] = useState("");
  const [broadcastTone, setBroadcastTone] = useState<BroadcastTone>("info");

  useEffect(() => {
    if (!controls) return;
    setMaintenanceMsg(controls.maintenanceMode.message || "");
    setBroadcastTitle(controls.broadcast.title || "");
    setBroadcastMsg(controls.broadcast.message || "");
    setBroadcastTone(controls.broadcast.tone || "info");
  }, [controls]);

  const pendingItems = (controls?.approvals || []).filter(
    (a) => a.kind === "google" && a.status === "pending"
  );
  const decidedItems = (controls?.approvals || [])
    .filter((a) => a.kind === "google" && a.status !== "pending")
    .slice(0, 8);

  const frozenSchools = controls?.frozenSchools || [];
  const frozenAccounts = controls?.frozenAccounts || [];

  const handleDecide = async (item: AccountApprovalItem, decision: "approved" | "rejected") => {
    setDecidingKey(item.key);
    try {
      await onDecideApproval(item, decision);
    } finally {
      setDecidingKey(null);
    }
  };

  const handlePolicyToggle = async () => {
    if (!controls) return;
    setSavingPolicy(true);
    try {
      await onTogglePolicy(!controls.requireSuperAdminApproval);
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleMaintenanceToggle = async (nextEnabled: boolean) => {
    setSavingMaintenance(true);
    try {
      await onSaveMaintenance(nextEnabled, maintenanceMsg);
    } finally {
      setSavingMaintenance(false);
    }
  };

  const handleBroadcastSubmit = async (enabled: boolean) => {
    setSavingBroadcast(true);
    try {
      await onSaveBroadcast({
        enabled,
        title: broadcastTitle,
        message: broadcastMsg,
        tone: broadcastTone,
      });
    } finally {
      setSavingBroadcast(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Antrean ACC Akun Baru (Hanya ✓ dan ✗) */}
      <div className="bg-panel border border-line rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-lime-brand" />
              Antrean ACC Akun Google Baru
              {pendingItems.length > 0 && (
                <span className="px-2 py-0.5 rounded-full text-xs font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-400/40">
                  {pendingItems.length}
                </span>
              )}
            </h2>
            <p className="text-xs text-muted mt-1">
              Khusus akun <strong className="text-ink">Email Google</strong> dari Admin Sekolah. Cukup klik{" "}
              <strong className="text-emerald-300">✓ ACC</strong> atau{" "}
              <strong className="text-rose-300">✗ Tolak</strong>. Akun Username &amp; Password otomatis aktif.
            </p>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void onRefresh()}
            className="h-9 px-3 rounded-xl bg-panel-alt border border-line hover:border-line-strong text-xs font-semibold text-ink inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Segarkan
          </button>
        </div>

        {pendingItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line bg-panel-alt/30 py-8 text-center text-sm text-muted">
            Tidak ada akun baru yang menunggu ACC saat ini.
          </div>
        ) : (
          <div className="space-y-2.5">
            {pendingItems.map((item) => {
              const busy = decidingKey === item.key;
              return (
                <div
                  key={item.key}
                  className="rounded-xl border border-amber-400/35 bg-panel-alt/50 px-4 py-3 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-white truncate">{item.nama}</span>
                      <span className="text-[11px] font-semibold text-sky-300">
                        {roleLabelShort(item.role)}
                      </span>
                      <span className="text-[11px] text-muted">
                        · {item.kind === "google" ? "Google" : "Username"}
                      </span>
                    </div>
                    <div className="text-xs font-mono text-ink/90 truncate">{item.identifier}</div>
                    <div className="text-[11px] text-muted truncate">
                      {item.schoolName || schoolNameById.get(item.schoolId) || item.schoolId || "Tanpa Sekolah"} · Diajukan oleh {item.requestedBy}
                      {item.requestedAt ? ` · ${formatShortTime(item.requestedAt)}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDecide(item, "approved")}
                      title="ACC (Setujui)"
                      aria-label={`ACC ${item.nama}`}
                      className="w-10 h-10 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/50 text-emerald-300 grid place-items-center transition disabled:opacity-50"
                    >
                      {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-5 h-5" />}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDecide(item, "rejected")}
                      title="Tolak"
                      aria-label={`Tolak ${item.nama}`}
                      className="w-10 h-10 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-300 grid place-items-center transition disabled:opacity-50"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {decidedItems.length > 0 && (
          <div className="pt-2 border-t border-line/70 space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Keputusan Terakhir
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {decidedItems.map((item) => (
                <div
                  key={item.key}
                  className="rounded-lg bg-panel-alt/40 border border-line/60 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0 truncate">
                    <span className="font-semibold text-white">{item.nama}</span>
                    <span className="text-muted"> · {item.identifier}</span>
                  </div>
                  <span
                    className={`font-bold shrink-0 ${
                      item.status === "approved" ? "text-emerald-300" : "text-rose-300"
                    }`}
                  >
                    {item.status === "approved" ? "✓ ACC" : "✗ Ditolak"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 2. Kebijakan ACC Admin Sekolah */}
      <div className="bg-panel border border-line rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-300" />
            Wajib ACC SuperAdmin untuk Email Google Baru
          </h3>
          <p className="text-xs text-muted leading-relaxed">
            Jika aktif, setiap akun <strong className="text-ink">Email Google</strong> baru yang didaftarkan Admin Sekolah otomatis berstatus{" "}
            <strong className="text-ink">Menunggu ACC</strong> hingga Anda menekan ✓ di atas. Akun Username &amp; Password tetap otomatis aktif (tetap bisa dibekukan, di-kick, atau terdampak maintenance).
          </p>
        </div>
        <button
          type="button"
          disabled={savingPolicy || !controls}
          onClick={() => void handlePolicyToggle()}
          className={`h-10 px-5 rounded-xl font-bold text-xs shrink-0 transition inline-flex items-center gap-2 disabled:opacity-50 ${
            controls?.requireSuperAdminApproval
              ? "bg-lime-brand text-obsidian"
              : "bg-panel-alt border border-line text-ink hover:border-line-strong"
          }`}
        >
          {savingPolicy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          {controls?.requireSuperAdminApproval ? "AKTIF (Wajib ACC)" : "NONAKTIF (Langsung Aktif)"}
        </button>
      </div>

      {/* 3. Mode Maintenance & Broadcast */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Maintenance */}
        <div className="bg-panel border border-line rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                <Wrench className="w-4 h-4 text-amber-300" />
                Mode Maintenance Global
              </h3>
              <p className="text-xs text-muted mt-1">
                Kunci sementara seluruh aplikasi. Hanya akun SuperAdmin yang tetap bisa masuk.
              </p>
            </div>
            <span
              className={`text-[11px] font-bold px-2 py-0.5 rounded-md border shrink-0 ${
                controls?.maintenanceMode.enabled
                  ? "bg-rose-500/20 text-rose-300 border-rose-400/40"
                  : "bg-panel-alt text-muted border-line"
              }`}
            >
              {controls?.maintenanceMode.enabled ? "AKTIF" : "MATI"}
            </span>
          </div>
          <textarea
            rows={3}
            value={maintenanceMsg}
            onChange={(e) => setMaintenanceMsg(e.target.value)}
            placeholder="Pesan yang tampil di layar guru saat pemeliharaan..."
            className="w-full rounded-xl bg-obsidian border border-line focus:border-amber-brand px-3.5 py-2.5 text-sm text-ink outline-none resize-none"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={savingMaintenance || !controls}
              onClick={() => void handleMaintenanceToggle(true)}
              className="h-10 px-4 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              {savingMaintenance && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {controls?.maintenanceMode.enabled ? "Simpan Pesan" : "Aktifkan Maintenance"}
            </button>
            {controls?.maintenanceMode.enabled && (
              <button
                type="button"
                disabled={savingMaintenance}
                onClick={() => void handleMaintenanceToggle(false)}
                className="h-10 px-4 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-xs font-bold disabled:opacity-50"
              >
                Buka Aplikasi Kembali
              </button>
            )}
          </div>
        </div>

        {/* Broadcast */}
        <div className="bg-panel border border-line rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-sky-300" />
                Pengumuman Global (Broadcast)
              </h3>
              <p className="text-xs text-muted mt-1">
                Tampilkan banner pengumuman di bagian atas layar semua sekolah.
              </p>
            </div>
            <span
              className={`text-[11px] font-bold px-2 py-0.5 rounded-md border shrink-0 ${
                controls?.broadcast.enabled
                  ? "bg-sky-500/20 text-sky-300 border-sky-400/40"
                  : "bg-panel-alt text-muted border-line"
              }`}
            >
              {controls?.broadcast.enabled ? "TAMPIL" : "MATI"}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={broadcastTitle}
              onChange={(e) => setBroadcastTitle(e.target.value)}
              placeholder="Judul singkat (opsional)"
              maxLength={100}
              className="sm:col-span-2 h-10 rounded-xl bg-obsidian border border-line focus:border-sky-400 px-3.5 text-sm text-ink outline-none"
            />
            <select
              value={broadcastTone}
              onChange={(e) => setBroadcastTone(e.target.value as BroadcastTone)}
              className="h-10 rounded-xl bg-obsidian border border-line focus:border-sky-400 px-3 text-xs font-semibold text-ink outline-none"
            >
              <option value="info">Info (Biru)</option>
              <option value="warning">Peringatan (Kuning)</option>
              <option value="success">Sukses (Hijau)</option>
            </select>
          </div>
          <textarea
            rows={2}
            value={broadcastMsg}
            onChange={(e) => setBroadcastMsg(e.target.value)}
            placeholder="Isi pengumuman untuk seluruh sekolah..."
            maxLength={500}
            className="w-full rounded-xl bg-obsidian border border-line focus:border-sky-400 px-3.5 py-2.5 text-sm text-ink outline-none resize-none"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={savingBroadcast || !broadcastMsg.trim()}
              onClick={() => void handleBroadcastSubmit(true)}
              className="h-10 px-4 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              {savingBroadcast && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Kirim ke Semua Sekolah
            </button>
            {controls?.broadcast.enabled && (
              <button
                type="button"
                disabled={savingBroadcast}
                onClick={() => void handleBroadcastSubmit(false)}
                className="h-10 px-4 rounded-xl bg-panel-alt border border-line hover:border-line-strong text-muted hover:text-ink text-xs font-bold disabled:opacity-50"
              >
                Sembunyikan
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 4. Daftar Pembekuan Aktif (Quick Unfreeze) */}
      {(frozenSchools.length > 0 || frozenAccounts.length > 0) && (
        <div className="bg-panel border border-rose-400/35 rounded-2xl p-5 sm:p-6 space-y-3">
          <h3 className="font-display font-bold text-base text-rose-200 flex items-center gap-2">
            <Snowflake className="w-4 h-4 text-rose-300" />
            Sedang Dibekukan
          </h3>
          <div className="flex flex-wrap gap-2">
            {frozenSchools.map((sid) => (
              <button
                key={`sch:${sid}`}
                type="button"
                disabled={unfreezingId === `sch:${sid}`}
                onClick={async () => {
                  setUnfreezingId(`sch:${sid}`);
                  try {
                    await onUnfreezeSchool(sid);
                  } finally {
                    setUnfreezingId(null);
                  }
                }}
                className="h-9 px-3 rounded-xl bg-rose-500/15 border border-rose-400/40 text-xs text-rose-100 inline-flex items-center gap-2 hover:bg-emerald-500/15 hover:border-emerald-400/40 hover:text-emerald-200 transition"
              >
                <span className="font-bold">Sekolah:</span>
                <span>{schoolNameById.get(sid) || sid}</span>
                <LockOpen className="w-3.5 h-3.5" />
              </button>
            ))}
            {frozenAccounts.map((key) => (
              <button
                key={`acc:${key}`}
                type="button"
                disabled={unfreezingId === `acc:${key}`}
                onClick={async () => {
                  setUnfreezingId(`acc:${key}`);
                  try {
                    await onUnfreezeAccount(key);
                  } finally {
                    setUnfreezingId(null);
                  }
                }}
                className="h-9 px-3 rounded-xl bg-rose-500/15 border border-rose-400/40 text-xs text-rose-100 inline-flex items-center gap-2 hover:bg-emerald-500/15 hover:border-emerald-400/40 hover:text-emerald-200 transition"
              >
                <span className="font-mono">{key}</span>
                <LockOpen className="w-3.5 h-3.5" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
