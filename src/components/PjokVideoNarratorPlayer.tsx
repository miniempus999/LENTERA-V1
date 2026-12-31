import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Headphones,
  Loader2,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { MateriAvatarStyle } from "../types";
import { sportAudio } from "../pjok2/lib/sportAudioEngine";
import type { PjokCaborId } from "../utils/pjokMediaStore";
import {
  buildBuiltinVideoNarration,
  canCaptureVideoFrames,
  captureKeyframesFromVideoUrl,
  findActiveSegmentIndex,
  getCachedAiVideoNarration,
  saveCachedAiVideoNarration,
  type VideoNarrationScript,
} from "../utils/pjokVideoNarration";
import { FloatingTeacherPresenter } from "./FloatingTeacherPresenter";
import { TtsVoicePreviewModal } from "./TtsVoicePreviewModal";

interface PjokVideoNarratorPlayerProps {
  videoUrl: string;
  title: string;
  fileName: string;
  cabor: PjokCaborId;
  caborLabel: string;
  description?: string;
  getAuthToken?: () => Promise<string | null>;
  onNotify?: (text: string, type?: "success" | "error" | "info") => void;
}

const VOICE_OPTIONS: Array<{ id: MateriAvatarStyle; label: string }> = [
  { id: "guru_pjok", label: "PJOK" },
  { id: "pak_guru", label: "Pak Guru" },
  { id: "bu_guru", label: "Bu Guru" },
];

export const PjokVideoNarratorPlayer: React.FC<PjokVideoNarratorPlayerProps> = ({
  videoUrl,
  title,
  fileName,
  cabor,
  caborLabel,
  description,
  getAuthToken,
  onNotify,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastSpokenSegIdxRef = useRef<number>(-1);
  const autoAiAttemptedRef = useRef<boolean>(false);

  const cacheKey = useMemo(
    () => `${cabor}:${(fileName || title).toLowerCase().trim()}`,
    [cabor, fileName, title]
  );

  const [script, setScript] = useState<VideoNarrationScript>(() => {
    const cached = getCachedAiVideoNarration(cacheKey);
    if (cached) return cached;
    return buildBuiltinVideoNarration(title, fileName, cabor, caborLabel);
  });
  const [activeSegIdx, setActiveSegIdx] = useState<number>(0);
  const [autoNarrate, setAutoNarrate] = useState<boolean>(true);
  const [showFloatingGuru, setShowFloatingGuru] = useState<boolean>(true);
  const [voiceStyle, setVoiceStyle] = useState<MateriAvatarStyle>("guru_pjok");
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const [voiceModalOpen, setVoiceModalOpen] = useState<boolean>(false);
  const [engineInfo, setEngineInfo] = useState<{
    engine: "ai" | "browser" | null;
    code?: string;
    message?: string;
  }>({ engine: null });

  // Reset script when switching to another video
  useEffect(() => {
    const cached = getCachedAiVideoNarration(cacheKey);
    setScript(cached || buildBuiltinVideoNarration(title, fileName, cabor, caborLabel));
    setActiveSegIdx(0);
    setVideoDuration(0);
    lastSpokenSegIdxRef.current = -1;
    autoAiAttemptedRef.current = false;
  }, [cacheKey, title, fileName, cabor, caborLabel]);

  // Configure sportAudio engine and subscribe to speaking state
  useEffect(() => {
    sportAudio.setAuthTokenProvider(getAuthToken ?? null);
    sportAudio.setAvatarStyle(voiceStyle);
    sportAudio.setVoiceEnabled(autoNarrate);
  }, [getAuthToken, voiceStyle, autoNarrate]);

  useEffect(() => {
    const unsubSpeak = sportAudio.subscribeSpeaking((speaking) => {
      setIsSpeaking(speaking);
    });
    const unsubStatus = sportAudio.subscribeEngineStatus((info) => {
      setEngineInfo(info);
    });
    return () => {
      unsubSpeak();
      unsubStatus();
      sportAudio.stopSpeech();
    };
  }, []);

  const speakSegment = useCallback(
    (idx: number, force = false) => {
      const seg = script.segments[idx];
      if (!seg) return;
      setActiveSegIdx(idx);
      lastSpokenSegIdxRef.current = idx;
      sportAudio.setAvatarStyle(voiceStyle);
      sportAudio.speak(seg.text, { force });
    },
    [script.segments, voiceStyle]
  );

  const handleAnalyzeWithAi = useCallback(
    async (silentIfNoAuth = false) => {
      if (isAnalyzing) return;
      setIsAnalyzing(true);
      try {
        const token = getAuthToken ? await getAuthToken() : null;
        if (!token) {
          if (!silentIfNoAuth) {
            onNotify?.("Masuk dengan akun guru untuk membaca video dengan AI.", "info");
          }
          return;
        }

        const captured = await captureKeyframesFromVideoUrl(videoUrl, 3);
        const res = await fetch("/api/pjok/video-narrate", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            title,
            fileName,
            cabor,
            durationSec: captured.durationSec || videoDuration || undefined,
            frames: captured.frames,
          }),
        });

        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          segments?: Array<{
            id?: string;
            label: string;
            text: string;
            startPct: number;
            endPct: number;
          }>;
          usedVisualFrames?: boolean;
          error?: string;
        } | null;

        if (!res.ok || !data?.ok || !Array.isArray(data.segments) || data.segments.length === 0) {
          if (!silentIfNoAuth) {
            onNotify?.(
              data?.error || "Gagal membaca video dengan AI. Narasi bawaan tetap aktif.",
              "error"
            );
          }
          return;
        }

        const nextScript: VideoNarrationScript = {
          title,
          source: "ai",
          segments: data.segments.map((seg, i) => ({
            id: seg.id || `ai_${i}`,
            label: seg.label,
            text: seg.text,
            startPct: seg.startPct,
            endPct: seg.endPct,
          })),
        };
        setScript(nextScript);
        saveCachedAiVideoNarration(cacheKey, nextScript);
        lastSpokenSegIdxRef.current = -1;
        setActiveSegIdx(0);

        if (!silentIfNoAuth) {
          onNotify?.(
            data.usedVisualFrames
              ? "Narasi AI selesai dibuat dari isi visual video!"
              : "Narasi AI selesai dibuat untuk video ini.",
            "success"
          );
        }

        if (autoNarrate && videoRef.current && !videoRef.current.paused) {
          setShowFloatingGuru(true);
          sportAudio.speak(nextScript.segments[0].text, { force: true });
          lastSpokenSegIdxRef.current = 0;
        }
      } catch {
        if (!silentIfNoAuth) {
          onNotify?.("Tidak dapat terhubung ke layanan AI. Menggunakan narasi bawaan.", "error");
        }
      } finally {
        setIsAnalyzing(false);
      }
    },
    [
      isAnalyzing,
      getAuthToken,
      videoUrl,
      title,
      fileName,
      cabor,
      videoDuration,
      cacheKey,
      autoNarrate,
      onNotify,
    ]
  );

  // For newly uploaded unrecognized videos, automatically try AI reading once
  useEffect(() => {
    if (script.source !== "fallback" || autoAiAttemptedRef.current || !getAuthToken) return;
    autoAiAttemptedRef.current = true;
    void handleAnalyzeWithAi(true);
  }, [script.source, getAuthToken, handleAnalyzeWithAi]);

  const handleVideoLoadedMetadata = () => {
    const el = videoRef.current;
    if (el && Number.isFinite(el.duration) && el.duration > 0) {
      setVideoDuration(el.duration);
    }
  };

  const handleVideoPlay = () => {
    if (!autoNarrate) return;
    const el = videoRef.current;
    const pct =
      el && Number.isFinite(el.duration) && el.duration > 0
        ? (el.currentTime / el.duration) * 100
        : 0;
    const idx = findActiveSegmentIndex(script.segments, pct);
    if (idx >= 0 && lastSpokenSegIdxRef.current !== idx) {
      setShowFloatingGuru(true);
      speakSegment(idx, true);
    }
  };

  const handleVideoTimeUpdate = () => {
    const el = videoRef.current;
    if (!el || !Number.isFinite(el.duration) || el.duration <= 0) return;
    const pct = (el.currentTime / el.duration) * 100;
    const idx = findActiveSegmentIndex(script.segments, pct);
    if (idx >= 0 && idx !== activeSegIdx) {
      setActiveSegIdx(idx);
    }
    if (
      autoNarrate &&
      !el.paused &&
      idx >= 0 &&
      idx !== lastSpokenSegIdxRef.current &&
      !sportAudio.isCurrentlySpeaking()
    ) {
      speakSegment(idx, true);
    }
  };

  const handleVideoPause = () => {
    sportAudio.stopSpeech();
    lastSpokenSegIdxRef.current = -1;
  };

  const handleVideoEnded = () => {
    lastSpokenSegIdxRef.current = -1;
  };

  const handleJumpSegment = (idx: number) => {
    const seg = script.segments[idx];
    if (!seg) return;
    setActiveSegIdx(idx);
    const el = videoRef.current;
    if (el && Number.isFinite(el.duration) && el.duration > 0) {
      el.currentTime = Math.max(0, (el.duration * seg.startPct) / 100);
    }
    setShowFloatingGuru(true);
    speakSegment(idx, true);
  };

  const handleToggleSpeak = () => {
    if (isSpeaking) {
      sportAudio.stopSpeech();
      lastSpokenSegIdxRef.current = -1;
      return;
    }
    setShowFloatingGuru(true);
    speakSegment(activeSegIdx >= 0 ? activeSegIdx : 0, true);
  };

  const activeSegment = script.segments[activeSegIdx] || script.segments[0];
  const allowCorsAttr =
    canCaptureVideoFrames(videoUrl) && !videoUrl.startsWith("blob:") && !videoUrl.startsWith("/");

  return (
    <div className="space-y-3.5">
      {/* Video Surface */}
      <div className="relative rounded-xl overflow-hidden bg-black border border-white/10">
        <video
          ref={videoRef}
          src={videoUrl}
          crossOrigin={allowCorsAttr ? "anonymous" : undefined}
          controls
          autoPlay
          playsInline
          onLoadedMetadata={handleVideoLoadedMetadata}
          onPlay={handleVideoPlay}
          onTimeUpdate={handleVideoTimeUpdate}
          onPause={handleVideoPause}
          onEnded={handleVideoEnded}
          className="w-full max-h-[56vh] mx-auto"
        />
      </div>

      {/* Narrator Controls Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-white/[0.04] border border-white/10 rounded-xl px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {/* Voice style switcher */}
          <div
            className="inline-flex items-center h-9 rounded-lg bg-black/40 border border-white/15 p-0.5 text-[11px] font-bold"
            role="group"
            aria-label="Pilih karakter suara guru"
          >
            {VOICE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  sportAudio.stopSpeech();
                  setVoiceStyle(opt.id);
                  sportAudio.setAvatarStyle(opt.id);
                }}
                className={`h-full px-2.5 rounded-md transition whitespace-nowrap ${
                  voiceStyle === opt.id
                    ? opt.id === "guru_pjok"
                      ? "bg-emerald-400 text-[#051020]"
                      : "bg-white text-[#051020]"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              sportAudio.stopSpeech();
              setVoiceModalOpen(true);
            }}
            className="h-9 px-3 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-slate-100 inline-flex items-center gap-1.5 transition whitespace-nowrap"
          >
            <Headphones className="w-3.5 h-3.5 text-sky-300" />
            <span>Contoh Suara</span>
          </button>

          <button
            type="button"
            onClick={() => setShowFloatingGuru((v) => !v)}
            className={`h-9 px-3 rounded-lg text-xs font-bold border transition whitespace-nowrap ${
              showFloatingGuru
                ? "bg-amber-400 border-amber-300 text-[#051020]"
                : "bg-white/10 border-white/15 text-slate-100 hover:bg-white/20"
            }`}
          >
            {showFloatingGuru ? "Karakter: Aktif" : "Karakter 3D"}
          </button>

          <button
            type="button"
            onClick={() => {
              setAutoNarrate((prev) => {
                const next = !prev;
                if (!next) {
                  sportAudio.stopSpeech();
                  lastSpokenSegIdxRef.current = -1;
                }
                return next;
              });
            }}
            className={`h-9 px-3 rounded-lg text-xs font-semibold border inline-flex items-center gap-1.5 transition whitespace-nowrap ${
              autoNarrate
                ? "bg-emerald-500/20 border-emerald-400/50 text-emerald-200"
                : "bg-white/5 border-white/15 text-slate-300 hover:text-white"
            }`}
          >
            {autoNarrate ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span>{autoNarrate ? "Auto Narasi" : "Narasi Manual"}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {getAuthToken && (
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => void handleAnalyzeWithAi(false)}
              title="Biarkan AI melihat cuplikan video untuk membuat narasi lebih spesifik"
              className="h-9 px-3 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/50 text-violet-200 text-xs font-bold inline-flex items-center gap-1.5 transition disabled:opacity-60 whitespace-nowrap"
            >
              {isAnalyzing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>{isAnalyzing ? "Membaca video..." : "Baca Video AI"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleSpeak}
            className={`h-9 px-4 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap ${
              isSpeaking
                ? "bg-rose-500 hover:bg-rose-600 text-white"
                : "bg-[#38bdf8] hover:brightness-105 text-[#051020]"
            }`}
          >
            {isSpeaking ? (
              <>
                <Square className="w-3.5 h-3.5" />
                <span>Hentikan</span>
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5" />
                <span>Bacakan</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Live Subtitle / Coaching Narration Panel */}
      {activeSegment && (
        <div className="bg-[#0f172a] border border-emerald-400/25 rounded-xl p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {script.segments.map((seg, idx) => (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() => handleJumpSegment(idx)}
                  className={`h-7 px-2.5 rounded-md text-[11px] font-semibold transition whitespace-nowrap ${
                    idx === activeSegIdx
                      ? "bg-emerald-400 text-[#051020]"
                      : "bg-white/[0.06] text-slate-300 hover:bg-white/[0.12] hover:text-white"
                  }`}
                >
                  {idx + 1}. {seg.label}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-slate-400 font-medium whitespace-nowrap">
              {script.source === "ai"
                ? "Narasi AI Visual"
                : script.source === "builtin"
                  ? "Narasi Teknik PJOK"
                  : "Narasi Otomatis"}
            </span>
          </div>

          <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
            {activeSegment.text}
          </p>
        </div>
      )}

      {engineInfo.engine === "browser" && engineInfo.message && (
        <div className="rounded-xl bg-amber-500/10 border border-amber-400/35 px-3.5 py-2 flex items-start gap-2 text-xs text-amber-100 leading-relaxed">
          <AlertCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <span>{engineInfo.message}</span>
        </div>
      )}

      {description && (
        <p className="text-xs text-slate-400 leading-relaxed">{description}</p>
      )}

      {/* Draggable & Resizable Animated 3D Teacher Narrator */}
      {showFloatingGuru && (
        <FloatingTeacherPresenter
          avatarStyle={voiceStyle}
          isTalking={isSpeaking}
          onChangeAvatar={(next) => {
            sportAudio.stopSpeech();
            setVoiceStyle(next);
            sportAudio.setAvatarStyle(next);
          }}
          onHide={() => setShowFloatingGuru(false)}
          storageKey="lentera_pjok_video_guru_v1"
          defaultScale={0.82}
          bottomClearance={48}
          zIndexClass="z-[70]"
        />
      )}

      <TtsVoicePreviewModal
        open={voiceModalOpen}
        activeAvatarStyle={voiceStyle}
        getAuthToken={getAuthToken}
        onClose={() => setVoiceModalOpen(false)}
        onSelectVoice={(av) => {
          sportAudio.stopSpeech();
          setVoiceStyle(av);
          sportAudio.setAvatarStyle(av);
        }}
        onNotify={onNotify}
      />
    </div>
  );
};
