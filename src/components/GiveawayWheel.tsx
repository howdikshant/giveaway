"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import Image from "next/image";

/* ── Types ────────────────────────────────────────────────── */
type Phase = "idle" | "spinning" | "winner" | "final";

/* ── Colours for wheel segments ───────────────────────────── */
const SEGMENT_COLORS: [string, string][] = [
  ["#e65100", "#bf3600"],
  ["#4a148c", "#310966"],
  ["#c62828", "#8b1a1a"],
  ["#1a0033", "#0d001a"],
  ["#8b1a1a", "#6b0f0f"],
  ["#6a1b9a", "#4a148c"],
  ["#d84315", "#bf360c"],
  ["#311b92", "#1a0066"],
];

const CONFETTI_COLORS = [
  "#ffd700", "#e65100", "#c62828", "#4a148c",
  "#f5d5a0", "#ff6f00", "#8e24aa", "#ffab00",
];

const TOTAL_ROUNDS = 5;

/* ══════════════════════════════════════════════════════════ */
export default function GiveawayWheel() {
  /* ── State ──────────────────────────────────────────────── */
  const [availableNames, setAvailableNames] = useState<string[]>([]);
  const [winners, setWinners] = useState<string[]>([]);
  const [currentRound, setCurrentRound] = useState(0);
  const [phase, setPhase] = useState<Phase>("idle");
  const [latestWinner, setLatestWinner] = useState("");

  /* ── Refs ───────────────────────────────────────────────── */
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const confettiRef = useRef<HTMLCanvasElement>(null);
  const rotationRef = useRef(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const confettiPiecesRef = useRef<ConfettiPiece[]>([]);
  const confettiAnimRef = useRef(false);

  /* ── Load names.json ────────────────────────────────────── */
  useEffect(() => {
    fetch("/names.json")
      .then((r) => r.json())
      .then((data) => {
        const unique = [...new Set<string>(data.names)];
        setAvailableNames(unique);
      })
      .catch(console.error);
  }, []);

  /* ── Draw wheel whenever availableNames or phase changes ── */
  const drawWheel = useCallback(
    (angle: number) => {
      const canvas = canvasRef.current;
      if (!canvas || availableNames.length === 0) return;
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      const ctx = canvas.getContext("2d")!;
      ctx.scale(dpr, dpr);

      const w = rect.width;
      const h = rect.height;
      const cx = w / 2;
      const cy = h / 2;
      const radius = Math.min(cx, cy) - 4;
      const total = availableNames.length;
      const arc = (2 * Math.PI) / total;

      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);

      for (let i = 0; i < total; i++) {
        const startAngle = i * arc - Math.PI / 2;
        const endAngle = startAngle + arc;
        const colors = SEGMENT_COLORS[i % SEGMENT_COLORS.length];

        const grad = ctx.createRadialGradient(0, 0, radius * 0.15, 0, 0, radius);
        grad.addColorStop(0, colors[1]);
        grad.addColorStop(1, colors[0]);

        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, radius, startAngle, endAngle);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, radius, startAngle, endAngle);
        ctx.closePath();
        ctx.strokeStyle = "rgba(212,165,116,0.15)";
        ctx.lineWidth = 1;
        ctx.stroke();

        // Name text
        ctx.save();
        ctx.rotate(startAngle + arc / 2);
        const name = availableNames[i];
        const maxLen = 14;
        const display = name.length > maxLen ? name.slice(0, maxLen - 1) + "…" : name;
        const fontSize = total > 30 ? 16 : total > 20 ? 20 : total > 15 ? 24 : 28;
        ctx.font = `600 ${fontSize}px 'Rajdhani', sans-serif`;
        ctx.fillStyle = "#fff";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.shadowColor = "rgba(0,0,0,0.6)";
        ctx.shadowBlur = 3;
        ctx.fillText(display, radius - 12, 0);
        ctx.restore();
      }

      // Outer ring glow
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, 2 * Math.PI);
      ctx.strokeStyle = "rgba(255,215,0,0.3)";
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.restore();
    },
    [availableNames]
  );

  /* Initial draw */
  useEffect(() => {
    if (availableNames.length > 0) drawWheel(rotationRef.current);
  }, [availableNames, drawWheel]);

  /* Resize handler */
  useEffect(() => {
    const handler = () => drawWheel(rotationRef.current);
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, [drawWheel]);

  /* ── Audio helpers ──────────────────────────────────────── */
  function getAudioCtx() {
    if (!audioCtxRef.current)
      audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    return audioCtxRef.current;
  }

  function playTick() {
    const ac = getAudioCtx();
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.frequency.value = 800 + Math.random() * 400;
    osc.type = "sine";
    gain.gain.setValueAtTime(0.08, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.05);
    osc.start(ac.currentTime);
    osc.stop(ac.currentTime + 0.05);
  }

  function playWinSound() {
    const ac = getAudioCtx();
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.frequency.value = freq;
      osc.type = "sine";
      gain.gain.setValueAtTime(0.12, ac.currentTime + i * 0.15);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + i * 0.15 + 0.4);
      osc.start(ac.currentTime + i * 0.15);
      osc.stop(ac.currentTime + i * 0.15 + 0.4);
    });
  }

  /* ── Confetti ───────────────────────────────────────────── */
  interface ConfettiPiece {
    x: number; y: number; w: number; h: number;
    color: string; rotation: number; rotSpeed: number;
    vx: number; vy: number; opacity: number;
  }

  function launchConfetti() {
    const cc = confettiRef.current;
    if (!cc) return;
    cc.width = window.innerWidth;
    cc.height = window.innerHeight;
    const pieces: ConfettiPiece[] = [];
    for (let i = 0; i < 150; i++) {
      pieces.push({
        x: Math.random() * cc.width,
        y: -20 - Math.random() * 200,
        w: 6 + Math.random() * 8,
        h: 4 + Math.random() * 6,
        color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        rotation: Math.random() * 360,
        rotSpeed: (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 4,
        vy: 2 + Math.random() * 4,
        opacity: 1,
      });
    }
    confettiPiecesRef.current = pieces;
    if (!confettiAnimRef.current) {
      confettiAnimRef.current = true;
      animateConfetti();
    }
  }

  function animateConfetti() {
    const cc = confettiRef.current;
    if (!cc) return;
    const ctx = cc.getContext("2d")!;
    ctx.clearRect(0, 0, cc.width, cc.height);
    let alive = false;
    confettiPiecesRef.current.forEach((p) => {
      if (p.opacity <= 0) return;
      alive = true;
      p.x += p.vx;
      p.y += p.vy;
      p.rotation += p.rotSpeed;
      p.vy += 0.05;
      if (p.y > cc.height) p.opacity -= 0.02;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate((p.rotation * Math.PI) / 180);
      ctx.globalAlpha = Math.max(0, p.opacity);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    });
    if (alive) requestAnimationFrame(animateConfetti);
    else {
      confettiAnimRef.current = false;
      ctx.clearRect(0, 0, cc.width, cc.height);
    }
  }

  /* ── Spin ───────────────────────────────────────────────── */
  function spin() {
    if (phase !== "idle" || currentRound >= TOTAL_ROUNDS || availableNames.length === 0) return;
    setPhase("spinning");

    const total = availableNames.length;
    const arc = (2 * Math.PI) / total;
    const winnerIdx = Math.floor(Math.random() * total);
    const targetAngle = -(winnerIdx * arc + arc / 2);
    const fullRots = 5 + Math.floor(Math.random() * 5);
    const totalRot = fullRots * 2 * Math.PI + targetAngle - (rotationRef.current % (2 * Math.PI));
    const duration = 5000 + Math.random() * 2000;
    const startTime = performance.now();
    const startRot = rotationRef.current;
    let lastSeg = -1;

    function animate(now: number) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 4);
      const rot = startRot + totalRot * eased;
      rotationRef.current = rot;
      drawWheel(rot);

      const norm = ((rot % (2 * Math.PI)) + 4 * Math.PI) % (2 * Math.PI);
      const seg = Math.floor(norm / arc) % total;
      if (seg !== lastSeg) {
        lastSeg = seg;
        if (progress < 0.9) playTick();
      }

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        const winner = availableNames[winnerIdx];
        setLatestWinner(winner);
        setWinners((prev) => [...prev, winner]);
        setCurrentRound((r) => r + 1);
        setAvailableNames((prev) => prev.filter((_, i) => i !== winnerIdx));
        setTimeout(() => {
          playWinSound();
          launchConfetti();
          setPhase("winner");
        }, 300);
      }
    }
    requestAnimationFrame(animate);
  }

  /* ── Continue / final ───────────────────────────────────── */
  function handleContinue() {
    if (currentRound >= TOTAL_ROUNDS) {
      setPhase("final");
      setTimeout(() => {
        playWinSound();
        launchConfetti();
      }, 400);
    } else {
      setPhase("idle");
    }
  }

  /* ── Keyboard ───────────────────────────────────────────── */
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.key === "Enter") {
        e.preventDefault();
        if (phase === "idle") spin();
        else if (phase === "winner") handleContinue();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentRound, availableNames]);

  /* ══════════════════════════════════════════════════════════
     RENDER
  ══════════════════════════════════════════════════════════ */
  return (
    <>
      {/* ── Background ────────────────────────────────────── */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        {/* Savara Banner Background — desktop */}
        <Image
          src="/media/hero-2560.webp"
          alt=""
          fill
          priority
          quality={95}
          sizes="100vw"
          className="hidden object-cover sm:block"
          style={{ objectPosition: "center" }}
        />
        {/* Savara Banner Background — mobile */}
        <Image
          src="/media/hero-mobile-1170x2532.webp"
          alt=""
          fill
          priority
          quality={90}
          sizes="100vw"
          className="object-cover sm:hidden"
          style={{ objectPosition: "center" }}
        />
        {/* Dark overlay */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(10,4,8,0.30) 0%, rgba(10,4,8,0.60) 70%, rgba(10,4,8,0.82) 100%)",
          }}
        />
        {/* Color tint overlays */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(to bottom, rgba(10,4,8,0.2) 0%, transparent 30%, transparent 70%, rgba(10,4,8,0.6) 100%)",
          }}
        />
        {/* Orange glow left */}
        <div
          className="absolute -left-32 top-10 h-96 w-96 rounded-full blur-[140px]"
          style={{ background: "rgba(230,81,0,0.14)" }}
        />
        {/* Purple glow right */}
        <div
          className="absolute -right-32 bottom-10 h-96 w-96 rounded-full blur-[140px]"
          style={{ background: "rgba(74,20,140,0.18)" }}
        />
        {/* Subtle texture */}
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              'url("data:image/svg+xml,%3Csvg width=\'60\' height=\'60\' viewBox=\'0 0 60 60\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%23d4a574\' fill-opacity=\'0.4\'%3E%3Cpath d=\'M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")',
          }}
        />
      </div>

      {/* ── Floating gold particles ─────────────────────────── */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        {Array.from({ length: 18 }).map((_, i) => (
          <span
            key={i}
            className="absolute rounded-full"
            style={{
              width: 2 + Math.random() * 4,
              height: 2 + Math.random() * 4,
              left: `${Math.random() * 100}%`,
              background: ["rgba(255,215,0,0.3)", "rgba(230,81,0,0.25)", "rgba(74,20,140,0.2)", "rgba(212,165,116,0.2)"][i % 4],
              animation: `particleFloat ${8 + Math.random() * 12}s linear ${Math.random() * 10}s infinite`,
            }}
          />
        ))}
      </div>

      {/* ── Main Page ─────────────────────────────────────── */}
      <main className="relative z-10 flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 py-8">
        {/* Logo + Title */}
        <div className="mb-6 flex flex-col items-center text-center">
          <Image
            src="/white_logo.png"
            alt="SAVĀRA Logo"
            width={250}
            height={250}
            className="mb-3 drop-shadow-[0_0_30px_rgba(230,81,0,0.3)]"
            priority
          />
          <p
            className="text-xs font-semibold uppercase tracking-[0.45em] sm:text-sm"
            style={{
              fontFamily: "var(--font-rajdhani), sans-serif",
              color: "var(--savara-gold)",
              opacity: 0.8,
            }}
          >
            SAVĀRA Presents
          </p>
          <h1
            className="mt-2 text-center text-3xl font-black uppercase tracking-tight sm:text-4xl md:text-5xl"
            style={{
              fontFamily: "var(--font-cinzel), serif",
              background: "linear-gradient(135deg, #ffd700, #e65100, #ffd700, #d4a574)",
              backgroundSize: "300% 100%",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
              animation: "titleShimmer 4s ease-in-out infinite",
              filter: "drop-shadow(0 0 30px rgba(255,215,0,0.3))",
            }}
          >
            Golden Ticket Giveaway
          </h1>
        </div>

        {/* Round indicator */}
        <p
          className="mb-2 text-sm uppercase tracking-[0.3em] sm:text-base"
          style={{
            fontFamily: "var(--font-cinzel), serif",
            color: "var(--savara-gold)",
            opacity: 0.75,
          }}
        >
          {currentRound >= TOTAL_ROUNDS
            ? "All Rounds Complete!"
            : `Round ${currentRound + 1} of ${TOTAL_ROUNDS}`}
        </p>

        {/* Wheel */}
        <div className="relative mb-5" style={{ width: "min(800px, 95vmin)", height: "min(800px, 95vmin)" }}>
          {/* Pointer */}
          <div
            className="absolute left-1/2 top-[-18px] z-10 -translate-x-1/2"
            style={{
              width: 0,
              height: 0,
              borderLeft: "18px solid transparent",
              borderRight: "18px solid transparent",
              borderTop: "40px solid #ffd700",
              filter: "drop-shadow(0 4px 15px rgba(255,215,0,0.6))",
            }}
          />
          <div
            className="absolute left-1/2 top-[-30px] z-10 h-5 w-5 -translate-x-1/2 rounded-full"
            style={{
              background: "#ffd700",
              boxShadow: "0 0 20px rgba(255,215,0,0.8)",
            }}
          />

          {/* Canvas */}
          <canvas
            ref={canvasRef}
            className="h-full w-full rounded-full"
            style={{
              filter: "drop-shadow(0 0 40px rgba(230,81,0,0.25)) drop-shadow(0 0 80px rgba(74,20,140,0.15))",
            }}
          />

          {/* Center hub */}
          <div
            className="absolute left-1/2 top-1/2 z-[5] flex h-[60px] w-[60px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full"
            style={{
              background: "radial-gradient(circle, #ffd700 0%, #e65100 60%, #8b1a1a 100%)",
              border: "3px solid rgba(255,215,0,0.5)",
              boxShadow: "0 0 30px rgba(255,215,0,0.4), inset 0 0 15px rgba(0,0,0,0.3)",
            }}
          >
            <span
              className="text-[0.65rem] font-bold uppercase tracking-wider text-white"
              style={{ fontFamily: "var(--font-cinzel), serif", textShadow: "0 1px 3px rgba(0,0,0,0.5)" }}
            >
              Spin
            </span>
          </div>
        </div>

        {/* Spin Button */}
        <button
          onClick={spin}
          disabled={phase !== "idle" || currentRound >= TOTAL_ROUNDS}
          className="group relative overflow-hidden rounded-full px-10 py-3 text-base font-bold uppercase tracking-[0.15em] text-white transition-all duration-300 hover:scale-105 disabled:cursor-not-allowed disabled:opacity-40 sm:text-lg"
          style={{
            fontFamily: "var(--font-cinzel), serif",
            background: "linear-gradient(135deg, var(--savara-orange), var(--savara-deep-red), var(--savara-purple))",
            backgroundSize: "200% 200%",
            border: "2px solid rgba(255,215,0,0.3)",
            boxShadow: "0 0 30px rgba(230,81,0,0.3), 0 0 60px rgba(74,20,140,0.15)",
            animation: phase === "idle" && currentRound < TOTAL_ROUNDS ? "btnGlow 3s ease-in-out infinite" : "none",
          }}
        >
          🎫 Spin the Wheel
        </button>
      </main>

      {/* ── Winner Overlay ─────────────────────────────────── */}
      {phase === "winner" && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center"
          style={{ background: "rgba(10,4,8,0.92)" }}
        >
          <div className="flex flex-col items-center text-center" style={{ animation: "winnerEnter 0.8s cubic-bezier(0.16,1,0.3,1)" }}>
            <div className="mb-2 text-6xl" style={{ animation: "ticketBounce 1.5s ease-in-out infinite" }}>
              🎫
            </div>
            <p
              className="mb-3 text-xs uppercase tracking-[0.5em] sm:text-sm"
              style={{ fontFamily: "var(--font-cinzel), serif", color: "var(--savara-gold)" }}
            >
              Golden Ticket Winner #{currentRound}
            </p>
            <h2
              className="mb-6 text-4xl font-black sm:text-5xl md:text-6xl"
              style={{
                fontFamily: "var(--font-cinzel), serif",
                background: "linear-gradient(135deg, #ffd700, #ffec8b, #ffd700, #e65100)",
                backgroundSize: "300% 100%",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
                animation: "titleShimmer 3s ease-in-out infinite",
                filter: "drop-shadow(0 0 40px rgba(255,215,0,0.5))",
              }}
            >
              {latestWinner}
            </h2>
            <button
              onClick={handleContinue}
              className="rounded-full border px-8 py-2 text-sm font-bold uppercase tracking-[0.2em] transition-all duration-300 hover:shadow-[0_0_20px_rgba(255,215,0,0.2)]"
              style={{
                fontFamily: "var(--font-cinzel), serif",
                color: "var(--savara-gold)",
                borderColor: "var(--savara-gold)",
                background: "transparent",
              }}
            >
              {currentRound >= TOTAL_ROUNDS ? "View All Winners" : `Continue to Round ${currentRound + 1}`}
            </button>
          </div>
        </div>
      )}

      {/* ── Final Results Overlay ──────────────────────────── */}
      {phase === "final" && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center"
          style={{ background: "rgba(10,4,8,0.95)" }}
        >
          <div className="flex max-w-[700px] flex-col items-center px-6 text-center">
            <Image
              src="/white_logo.png"
              alt="SAVĀRA"
              width={80}
              height={80}
              className="mb-4 drop-shadow-[0_0_25px_rgba(230,81,0,0.3)]"
            />
            <h2
              className="mb-1 text-3xl font-black uppercase sm:text-4xl"
              style={{
                fontFamily: "var(--font-cinzel), serif",
                background: "linear-gradient(135deg, #ffd700, #e65100, #ffd700)",
                backgroundSize: "300% 100%",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
                animation: "titleShimmer 4s ease-in-out infinite",
              }}
            >
              🏆 Golden Ticket Winners 🏆
            </h2>
            <p
              className="mb-8 text-xs uppercase tracking-[0.4em]"
              style={{ fontFamily: "var(--font-cinzel), serif", color: "var(--savara-gold)", opacity: 0.7 }}
            >
              SAVĀRA 2026 Giveaway
            </p>

            {winners.map((name, i) => (
              <div
                key={i}
                className="mb-4 flex w-full items-center gap-5 rounded-2xl px-6 py-4"
                style={{
                  border: "1px solid rgba(212,165,116,0.2)",
                  background:
                    "linear-gradient(135deg, rgba(10,4,8,0.7), rgba(20,10,28,0.7)), radial-gradient(circle at 18% 50%, rgba(230,81,0,0.12), transparent 50%), radial-gradient(circle at 82% 50%, rgba(74,20,140,0.15), transparent 50%)",
                  backdropFilter: "blur(8px)",
                  animation: `finalWinnerEnter 0.6s cubic-bezier(0.16,1,0.3,1) ${0.2 * (i + 1)}s both`,
                }}
              >
                <span
                  className="min-w-[50px] text-2xl font-black sm:text-3xl"
                  style={{
                    fontFamily: "var(--font-cinzel), serif",
                    color: "#ffd700",
                    textShadow: "0 0 20px rgba(255,215,0,0.4)",
                  }}
                >
                  #{i + 1}
                </span>
                <span
                  className="flex-1 text-left text-xl font-bold tracking-wide sm:text-2xl"
                  style={{ fontFamily: "var(--font-cinzel), serif", color: "var(--savara-cream)" }}
                >
                  {name}
                </span>
                <span className="text-3xl">🎫</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Confetti Canvas ────────────────────────────────── */}
      <canvas ref={confettiRef} className="pointer-events-none fixed inset-0 z-[300] h-full w-full" />

      {/* ── Inline Keyframes ──────────────────────────────── */}
      <style jsx global>{`
        @keyframes titleShimmer {
          0%, 100% { background-position: 0% center; }
          50%      { background-position: 100% center; }
        }
        @keyframes btnGlow {
          0%, 100% { background-position: 0% 50%; }
          50%      { background-position: 100% 50%; }
        }
        @keyframes winnerEnter {
          0%   { transform: scale(0.5) translateY(40px); opacity: 0; filter: blur(10px); }
          100% { transform: scale(1) translateY(0); opacity: 1; filter: blur(0); }
        }
        @keyframes ticketBounce {
          0%, 100% { transform: translateY(0) rotate(-5deg); }
          50%      { transform: translateY(-15px) rotate(5deg); }
        }
        @keyframes finalWinnerEnter {
          0%   { transform: translateX(-30px); opacity: 0; }
          100% { transform: translateX(0); opacity: 1; }
        }
        @keyframes particleFloat {
          0%   { transform: translateY(100vh) scale(0); opacity: 0; }
          10%  { opacity: 0.6; }
          90%  { opacity: 0.6; }
          100% { transform: translateY(-20vh) scale(1); opacity: 0; }
        }
      `}</style>
    </>
  );
}
