"use client";

/**
 * Utilitário para emissão de feedback sonoro e háptico industrial (Poka-Yoke).
 * Utiliza a API nativa Web Audio API (AudioContext) para sintetizar tons sem dependências de arquivos externos.
 */

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioContextClass =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return null;

  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new AudioContextClass();
    } catch {
      return null;
    }
  }

  if (sharedAudioCtx.state === "suspended") {
    sharedAudioCtx.resume().catch(() => {});
  }

  return sharedAudioCtx;
}

/**
 * Emite bipe industrial e vibração correspondente:
 * - "success": Tom agudo ascendente rápido (880Hz -> 1320Hz, 90ms) + vibração suave [50ms].
 * - "error": Tom duplo grave descendente (220Hz / 160Hz, 250ms) + vibração de alerta [150ms, 80ms, 150ms].
 */
export function playPokaYokeBeep(type: "success" | "error") {
  // 1. Feedback Háptico (Vibração em dispositivos móveis/tablets)
  if (typeof navigator !== "undefined" && navigator.vibrate) {
    try {
      if (type === "success") {
        navigator.vibrate([50]);
      } else {
        navigator.vibrate([150, 80, 150]);
      }
    } catch {
      // Ignora restrições do navegador
    }
  }

  // 2. Feedback Sonoro Sintetizado
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  if (type === "success") {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.08);

    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.09);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.09);
  } else {
    // Tom Duplo Grave de Alerta Industrial
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();

    osc1.type = "sawtooth";
    osc1.frequency.setValueAtTime(220, now);
    osc1.frequency.linearRampToValueAtTime(180, now + 0.1);

    gain1.gain.setValueAtTime(0.2, now);
    gain1.gain.exponentialRampToValueAtTime(0.01, now + 0.1);

    osc1.connect(gain1);
    gain1.connect(ctx.destination);

    osc1.start(now);
    osc1.stop(now + 0.1);

    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();

    osc2.type = "sawtooth";
    osc2.frequency.setValueAtTime(180, now + 0.12);
    osc2.frequency.linearRampToValueAtTime(140, now + 0.24);

    gain2.gain.setValueAtTime(0.22, now + 0.12);
    gain2.gain.exponentialRampToValueAtTime(0.01, now + 0.25);

    osc2.connect(gain2);
    gain2.connect(ctx.destination);

    osc2.start(now + 0.12);
    osc2.stop(now + 0.25);
  }
}
