import React, { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, LogOut, Megaphone, ShieldAlert, Wrench, X } from "lucide-react";
import type { BroadcastState, MaintenanceState } from "../utils/superAdminControls";

const DISMISSED_BROADCAST_KEY = "lentera_dismissed_broadcast_v1";

export const GlobalBroadcastBanner: React.FC<{
  broadcast: BroadcastState;
  maintenanceActive?: boolean;
  isSuperAdmin?: boolean;
}> = ({ broadcast, maintenanceActive = false, isSuperAdmin = false }) => {
  const [dismissedStamp, setDismissedStamp] = useState<string>(() => {
    try {
      return window.sessionStorage.getItem(DISMISSED_BROADCAST_KEY) || "";
    } catch {
      return "";
    }
  });

  const stamp = broadcast.updatedAt || `${broadcast.title}:${broadcast.message}`;
  const showBroadcast = useMemo(
    () =>
      broadcast.enabled &&
      Boolean(broadcast.message.trim()) &&
      dismissedStamp !== stamp,
    [broadcast, dismissedStamp, stamp]
  );

  const handleDismiss = () => {
    setDismissedStamp(stamp);
    try {
      window.sessionStorage.setItem(DISMISSED_BROADCAST_KEY, stamp);
    } catch {
      // Ignore storage errors
    }
  };

  if (!showBroadcast && !(maintenanceActive && isSuperAdmin)) {
    return null;
  }

  const toneClasses =
    broadcast.tone === "warning"
      ? "bg-amber-500/15 border-amber-400/45 text-amber-100"
      : broadcast.tone === "success"
        ? "bg-emerald-500/15 border-emerald-400/45 text-emerald-100"
        : "bg-sky-500/15 border-sky-400/45 text-sky-100";

  const ToneIcon =
    broadcast.tone === "warning"
      ? AlertTriangle
      : broadcast.tone === "success"
        ? CheckCircle2
        : Megaphone;

  return (
    <div className="no-print w-full flex flex-col gap-1.5 px-4 sm:px-6 pt-2">
      {maintenanceActive && isSuperAdmin && (
        <div className="max-w-[1160px] w-full mx-auto rounded-xl border border-rose-400/50 bg-rose-500/15 px-3.5 py-2 flex items-center gap-2.5 text-xs text-rose-100">
          <ShieldAlert className="w-4 h-4 text-rose-300 shrink-0" />
          <span className="font-bold">Mode Maintenance Aktif</span>
          <span className="text-rose-200/85 truncate">
            — Saat ini hanya akun SuperAdmin yang dapat masuk ke aplikasi.
          </span>
        </div>
      )}
      {showBroadcast && (
        <div
          className={`max-w-[1160px] w-full mx-auto rounded-xl border px-3.5 py-2.5 flex items-start gap-2.5 text-xs ${toneClasses}`}
        >
          <ToneIcon className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0 leading-relaxed">
            {broadcast.title.trim() && (
              <strong className="font-bold mr-1.5">{broadcast.title.trim()}</strong>
            )}
            <span>{broadcast.message.trim()}</span>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Tutup pengumuman"
            className="w-6 h-6 rounded-lg hover:bg-white/10 grid place-items-center shrink-0 transition"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

export const MaintenanceScreen: React.FC<{
  maintenance: MaintenanceState;
  onLogout: () => void;
}> = ({ maintenance, onLogout }) => {
  return (
    <div className="min-h-screen bg-[#060d1e] text-ink flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-3xl border border-amber-400/35 bg-panel/95 p-7 sm:p-8 text-center space-y-5 shadow-2xl">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/15 border border-amber-400/40 grid place-items-center">
          <Wrench className="w-8 h-8 text-amber-300" />
        </div>
        <div className="space-y-2">
          <h1 className="font-display font-extrabold text-2xl text-white">
            Sedang Pemeliharaan
          </h1>
          <p className="text-sm text-muted leading-relaxed">
            {maintenance.message ||
              "Sistem sedang dalam pemeliharaan sebentar oleh SuperAdmin. Silakan coba kembali beberapa menit lagi."}
          </p>
        </div>
        <div className="pt-2 flex flex-col sm:flex-row gap-2.5 justify-center">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="h-10 px-5 rounded-xl bg-lime-brand text-obsidian font-bold text-sm hover:opacity-95 transition"
          >
            Coba Muat Ulang
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="h-10 px-5 rounded-xl bg-panel-alt border border-line text-ink font-semibold text-sm inline-flex items-center justify-center gap-2 hover:border-line-strong transition"
          >
            <LogOut className="w-4 h-4" />
            Keluar
          </button>
        </div>
      </div>
    </div>
  );
};
