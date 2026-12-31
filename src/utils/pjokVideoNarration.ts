import { PERAGA_LESSONS, type PeragaTechniqueLesson } from "../pjok2/lib/peragaData";
import type { PjokCaborId } from "./pjokMediaStore";

export interface VideoNarrationSegment {
  id: string;
  label: string;
  text: string;
  startPct: number;
  endPct: number;
}

export interface VideoNarrationScript {
  title: string;
  source: "builtin" | "ai" | "fallback";
  segments: VideoNarrationSegment[];
  updatedAt?: string;
}

const AI_CACHE_KEY = "lentera_pjok_video_narrations_v1";

function normalizeText(raw: string): string {
  return (raw || "")
    .toLowerCase()
    .replace(/\.mp4$|\.webm$|\.mov$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function joinBullets(bullets: string[], maxItems = 3): string {
  const cleaned = bullets
    .map((b) =>
      b
        .replace(/\(tanda kuning\)/gi, "")
        .replace(/\s+/g, " ")
        .trim()
        .replace(/[.]+$/, "")
    )
    .filter(Boolean)
    .slice(0, maxItems);
  if (cleaned.length === 0) return "";
  return `${cleaned.join(". ")}.`;
}

/**
 * Maps a video title/filename + cabor to the matching built-in PJOK 3D lesson
 * inside PERAGA_LESSONS so all 13 curated videos have instant accurate narration.
 */
export function matchPeragaLessonForVideo(
  title: string,
  fileName: string,
  cabor: PjokCaborId
): PeragaTechniqueLesson | null {
  const hay = normalizeText(`${fileName} ${title}`);

  const findById = (id: string) =>
    PERAGA_LESSONS.find((lesson) => lesson.id === id) || null;

  // Bola Basket
  if (cabor === "bola_basket" || /\bbasket\b/.test(hay)) {
    if (/\bchest\s*pass\b|\boper\s*dada\b/.test(hay)) return findById("bk_chest_pass");
    if (/\bbounce\s*pass\b|\boper\s*pantul\b/.test(hay)) return findById("bk_bounce_pass");
    if (/\boverhead\s*pass\b|\boper\s*atas\b/.test(hay)) return findById("bk_overhead_pass");
    if (/\blay\s*up\b|\blayup\b/.test(hay)) return findById("bk_layup");
    if (/\bdrib(el|le|bling)\b|\bmenggiring\b/.test(hay)) return findById("bk_dribble");
    if (/\bshoot(ing)?\b|\btembak\b|\bmenembak\b/.test(hay)) return findById("bk_shooting");
  }

  // Sepak Bola
  if (cabor === "sepak_bola" || /\bsepak\s*bola\b|\bbola\s*sepak\b|\bsoccer\b/.test(hay)) {
    if (/\bheading\b|\bsundul\b|\bmenyundul\b/.test(hay)) return findById("sb_sundulan");
    if (/\bmenghentikan\b|\bkontrol\b|\bcontrol\b|\bstop\b|\btrap\b/.test(hay)) {
      return findById("sb_kontrol_bola");
    }
    if (/\bmengoper\b|\bpassing\b|\boper\b/.test(hay)) return findById("sb_passing_dalam");
    if (/\bdrib(el|le|bling)\b|\bmenggiring\b/.test(hay)) return findById("sb_dribbling");
    if (/\bshoot(ing)?\b|\bmenendang\b|\btendang\b|\bkick\b/.test(hay)) {
      return findById("sb_menendang_punggung");
    }
  }

  // Bola Voli
  if (cabor === "bola_voli" || /\bvoli\b|\bvolley\b/.test(hay)) {
    if (/\bpassing\s*atas\b|\bset\s*up\b/.test(hay)) return findById("passing_atas");
    if (/\bpassing\s*bawah\b|\bbump\b/.test(hay)) return findById("passing_bawah");
    if (/\bservis\s*atas\b|\bservice\s*atas\b/.test(hay)) return findById("servis_atas");
    if (/\bservis\s*bawah\b|\bservice\s*bawah\b/.test(hay)) return findById("servis_bawah");
    if (/\bblock(ing)?\b|\btutup\s*net\b/.test(hay)) return findById("blocking");
    if (/\bsmash\b|\bspike\b/.test(hay)) return findById("smash");
    if (/\bdig\b|\bpenyelamatan\b/.test(hay)) return findById("dig");
  }

  // Bulu Tangkis
  if (cabor === "bulu_tangkis" || /\bbulu\s*tangkis\b|\bbadminton\b/.test(hay)) {
    if (/\bservis\s*pendek\b/.test(hay)) return findById("bt_servis_pendek");
    if (/\bservis\s*panjang\b/.test(hay)) return findById("bt_servis_panjang");
    if (/\blob\b|\bclear\b/.test(hay)) return findById("bt_lob");
    if (/\bsmash\b/.test(hay)) return findById("bt_smash");
    if (/\bdrop\s*shot\b|\bdropshot\b/.test(hay)) return findById("bt_dropshot");
  }

  // Loose fallback across all sports by exact technique keyword
  if (/\bchest\s*pass\b/.test(hay)) return findById("bk_chest_pass");
  if (/\bbounce\s*pass\b/.test(hay)) return findById("bk_bounce_pass");
  if (/\boverhead\s*pass\b/.test(hay)) return findById("bk_overhead_pass");
  if (/\bpassing\s*atas\b/.test(hay)) return findById("passing_atas");
  if (/\bpassing\s*bawah\b/.test(hay)) return findById("passing_bawah");
  if (/\bservis\s*atas\b/.test(hay)) return findById("servis_atas");
  if (/\bservis\s*bawah\b/.test(hay)) return findById("servis_bawah");
  if (/\bheading\b|\bsundul\b/.test(hay)) return findById("sb_sundulan");
  if (/\bmenghentikan\b/.test(hay)) return findById("sb_kontrol_bola");
  if (/\bmengoper\b/.test(hay)) return findById("sb_passing_dalam");

  return null;
}

function buildScriptFromLesson(
  title: string,
  lesson: PeragaTechniqueLesson
): VideoNarrationScript {
  const awalSlide = lesson.slides.find((s) => s.stepNumber === 1);
  const keySlide = lesson.slides.find(
    (s) => !s.stepNumber && !s.isTempo && s.camera.startsWith("closeup")
  );
  const kontakSlide = lesson.slides.find((s) => s.stepNumber === 2);
  const akhirSlide = lesson.slides.find((s) => s.stepNumber === 3);

  const introText = `Halo anak-anak hebat! Sekarang kita belajar teknik ${lesson.title}. ${
    lesson.tujuan || "Perhatikan urutan gerakannya dengan cermat ya."
  }`;

  const awalText = [
    "Tahap satu, sikap awal.",
    awalSlide ? joinBullets(awalSlide.bullets, 3) : "",
    keySlide ? `${keySlide.title}: ${joinBullets(keySlide.bullets, 2)}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const kontakText = [
    "Tahap dua, gerak inti dan perkenaan bola.",
    kontakSlide ? joinBullets(kontakSlide.bullets, 3) : "",
  ]
    .filter(Boolean)
    .join(" ");

  const akhirText = [
    "Tahap tiga, sikap akhir.",
    akhirSlide ? joinBullets(akhirSlide.bullets, 3) : "",
    "Bagus sekali! Ayo ulangi perlahan dan tetap jaga keselamatan saat berlatih.",
  ]
    .filter(Boolean)
    .join(" ");

  return {
    title: title || lesson.title,
    source: "builtin",
    segments: [
      { id: "intro", label: "Pembuka", text: introText, startPct: 0, endPct: 22 },
      { id: "awal", label: "Sikap Awal", text: awalText, startPct: 22, endPct: 50 },
      { id: "inti", label: "Gerak Inti", text: kontakText, startPct: 50, endPct: 78 },
      { id: "akhir", label: "Sikap Akhir", text: akhirText, startPct: 78, endPct: 100 },
    ],
  };
}

export function buildBuiltinVideoNarration(
  title: string,
  fileName: string,
  cabor: PjokCaborId,
  caborLabel: string
): VideoNarrationScript {
  const matched = matchPeragaLessonForVideo(title, fileName, cabor);
  if (matched) {
    return buildScriptFromLesson(title, matched);
  }

  return {
    title,
    source: "fallback",
    segments: [
      {
        id: "intro",
        label: "Pembuka",
        text: `Halo anak-anak! Mari kita amati video praktik ${title} pada cabang ${caborLabel}. Perhatikan posisi tubuh dari awal sampai akhir gerakan.`,
        startPct: 0,
        endPct: 34,
      },
      {
        id: "inti",
        label: "Gerak Inti",
        text: `Fokuskan pandangan pada koordinasi kaki, badan, dan tangan saat melakukan ${title}. Lakukan gerakan dengan tenang dan terkontrol.`,
        startPct: 34,
        endPct: 70,
      },
      {
        id: "akhir",
        label: "Penutup",
        text: `Jaga keseimbangan di akhir gerakan lalu kembali ke posisi siap. Klik tombol Baca Video AI jika ingin narasi otomatis yang membaca gambar video ini lebih detail.`,
        startPct: 70,
        endPct: 100,
      },
    ],
  };
}

function readAiCache(): Record<string, VideoNarrationScript> {
  try {
    const raw = localStorage.getItem(AI_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, VideoNarrationScript>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function getCachedAiVideoNarration(cacheKey: string): VideoNarrationScript | null {
  if (!cacheKey) return null;
  const cache = readAiCache();
  const hit = cache[cacheKey];
  if (!hit || !Array.isArray(hit.segments) || hit.segments.length === 0) return null;
  return hit;
}

export function saveCachedAiVideoNarration(
  cacheKey: string,
  script: VideoNarrationScript
): void {
  if (!cacheKey || !Array.isArray(script.segments) || script.segments.length === 0) return;
  try {
    const cache = readAiCache();
    cache[cacheKey] = {
      ...script,
      source: "ai",
      updatedAt: new Date().toISOString(),
    };
    const keys = Object.keys(cache);
    if (keys.length > 40) {
      for (const oldKey of keys.slice(0, keys.length - 40)) {
        delete cache[oldKey];
      }
    }
    localStorage.setItem(AI_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore storage quota issues cleanly
  }
}

export function canCaptureVideoFrames(url: string): boolean {
  if (!url) return false;
  if (url.startsWith("blob:") || url.startsWith("/")) return true;
  try {
    const parsed = new URL(url, window.location.origin);
    if (parsed.origin === window.location.origin) return true;
    return parsed.hostname === "raw.githubusercontent.com";
  } catch {
    return false;
  }
}

/**
 * Captures up to 3 lightweight JPEG keyframes from an active <video> element
 * using an offscreen canvas so Gemini can visually read silent MP4 demonstrations.
 */
export async function captureKeyframesFromVideoUrl(
  videoUrl: string,
  maxFrames = 3
): Promise<{
  durationSec: number;
  frames: Array<{ pct: number; mimeType: "image/jpeg"; data: string }>;
}> {
  if (!canCaptureVideoFrames(videoUrl)) {
    return { durationSec: 0, frames: [] };
  }

  return await new Promise((resolve) => {
    const probe = document.createElement("video");
    probe.muted = true;
    probe.playsInline = true;
    probe.preload = "auto";
    if (!videoUrl.startsWith("blob:") && !videoUrl.startsWith("/")) {
      probe.crossOrigin = "anonymous";
    }

    let settled = false;
    const finish = (result: {
      durationSec: number;
      frames: Array<{ pct: number; mimeType: "image/jpeg"; data: string }>;
    }) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      try {
        probe.pause();
        probe.removeAttribute("src");
        probe.load();
      } catch {
        // ignore cleanup error
      }
      resolve(result);
    };

    const timeoutId = window.setTimeout(() => {
      finish({ durationSec: Number.isFinite(probe.duration) ? probe.duration : 0, frames: [] });
    }, 12000);

    probe.onerror = () => finish({ durationSec: 0, frames: [] });

    probe.onloadedmetadata = async () => {
      const duration = Number.isFinite(probe.duration) && probe.duration > 0 ? probe.duration : 0;
      if (duration <= 0 || probe.videoWidth <= 0 || probe.videoHeight <= 0) {
        finish({ durationSec: duration, frames: [] });
        return;
      }

      const pcts = maxFrames <= 1 ? [50] : maxFrames === 2 ? [25, 75] : [15, 50, 82];
      const maxWidth = 448;
      const scale = Math.min(1, maxWidth / probe.videoWidth);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(160, Math.round(probe.videoWidth * scale));
      canvas.height = Math.max(90, Math.round(probe.videoHeight * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        finish({ durationSec: duration, frames: [] });
        return;
      }

      const captured: Array<{ pct: number; mimeType: "image/jpeg"; data: string }> = [];
      for (const pct of pcts) {
        const targetSec = Math.max(0.05, Math.min(duration - 0.05, (duration * pct) / 100));
        const seekOk = await new Promise<boolean>((resSeek) => {
          const timer = window.setTimeout(() => resSeek(false), 3200);
          probe.onseeked = () => {
            window.clearTimeout(timer);
            resSeek(true);
          };
          try {
            probe.currentTime = targetSec;
          } catch {
            window.clearTimeout(timer);
            resSeek(false);
          }
        });
        if (!seekOk) continue;

        try {
          ctx.drawImage(probe, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.62);
          const commaIdx = dataUrl.indexOf(",");
          const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : "";
          if (base64 && base64.length < 340000) {
            captured.push({ pct, mimeType: "image/jpeg", data: base64 });
          }
        } catch {
          // Canvas tainted or blocked by CORS -> stop gracefully without crashing
          break;
        }
      }

      finish({ durationSec: duration, frames: captured });
    };

    probe.src = videoUrl;
  });
}

export function findActiveSegmentIndex(
  segments: VideoNarrationSegment[],
  progressPct: number
): number {
  if (segments.length === 0) return -1;
  const clamped = Math.max(0, Math.min(100, progressPct));
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    const isLast = i === segments.length - 1;
    if (clamped >= seg.startPct && (isLast ? clamped <= 100 : clamped < seg.endPct)) {
      return i;
    }
  }
  return 0;
}
