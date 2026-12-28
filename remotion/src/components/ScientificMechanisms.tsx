import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { MechanismVisual } from "../types";

const PALETTE: Record<string, { primary: string; secondary: string; glow: string }> = {
  blue: { primary: "#3884FF", secondary: "#38D9FF", glow: "rgba(56, 132, 255, 0.38)" },
  cyan: { primary: "#38D9FF", secondary: "#7CF0FF", glow: "rgba(56, 217, 255, 0.38)" },
  green: { primary: "#24C47C", secondary: "#7DFFBD", glow: "rgba(36, 196, 124, 0.38)" },
  orange: { primary: "#FF842A", secondary: "#FFD633", glow: "rgba(255, 132, 42, 0.38)" },
  amber: { primary: "#FFC41C", secondary: "#FFF0A6", glow: "rgba(255, 196, 28, 0.38)" },
  red: { primary: "#EE425C", secondary: "#FF8599", glow: "rgba(238, 66, 92, 0.38)" },
  purple: { primary: "#8B5CF6", secondary: "#C4B5FD", glow: "rgba(139, 92, 246, 0.38)" },
};

function getTheme(accent?: string | null, discipline?: string) {
  if (accent && PALETTE[accent]) return PALETTE[accent];
  const d = (discipline || "").toLowerCase();
  if (d === "engineering" || d === "fisika") return PALETTE.blue;
  if (d === "biotech" || d === "biologi") return PALETTE.green;
  if (d === "energy" || d === "medisinal") return PALETTE.orange;
  if (d === "materials" || d === "matematika") return PALETTE.purple;
  return PALETTE.cyan;
}

const PROBABILITY_GROWTH_RE =
  /(probab|paradox|birthday|combin|exponent|growth|compound|odds|chance|log|rate|curve|stat|percent|p\(|c\(|n!|%)/i;


const SvgLabel: React.FC<{
  x: number;
  y: number;
  text: string;
  fill: string;
  fontSize?: number;
  fontWeight?: number;
  maxWidth?: number;
  textAnchor?: "start" | "middle" | "end";
}> = ({ x, y, text, fill, fontSize = 20, fontWeight = 800, maxWidth = 170, textAnchor = "middle" }) => {
  const clean = (text || "").trim();
  if (!clean) return null;
  const estWidth = clean.length * fontSize * 0.56;
  const scaledSize =
    estWidth <= maxWidth ? fontSize : Math.max(12, Math.floor((maxWidth / (clean.length * 0.56))));

  // If still wider than maxWidth at small font, wrap cleanly at word boundary into 2 lines
  if (clean.length * scaledSize * 0.56 > maxWidth * 1.05 && clean.includes(" ")) {
    const words = clean.split(/\s+/);
    let line1 = "";
    let line2 = "";
    for (const w of words) {
      if (!line1 || (`${line1} ${w}`).length * 13 * 0.56 <= maxWidth * 1.08) {
        line1 = line1 ? `${line1} ${w}` : w;
      } else {
        line2 = line2 ? `${line2} ${w}` : w;
      }
    }
    if (line2) {
      const twoLineSize = Math.max(11, Math.min(fontSize - 2, Math.floor(maxWidth / (Math.max(line1.length, line2.length) * 0.56))));
      return (
        <text x={x} y={y} fill={fill} fontSize={twoLineSize} fontWeight={fontWeight} textAnchor={textAnchor}>
          <tspan x={x} dy={-twoLineSize * 0.52}>{line1}</tspan>
          <tspan x={x} dy={twoLineSize * 1.12}>{line2}</tspan>
        </text>
      );
    }
  }

  return (
    <text x={x} y={y} fill={fill} fontSize={scaledSize} fontWeight={fontWeight} textAnchor={textAnchor}>
      {clean}
    </text>
  );
};

interface Props {
  mechanism: MechanismVisual;
  discipline: string;
  variant: "overlay" | "full_canvas";
}

export const ScientificMechanismCard: React.FC<Props> = ({
  mechanism,
  discipline,
  variant,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const theme = getTheme(mechanism.accent_color, discipline);
  const enter = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 130, mass: 0.7 },
  });
  const tSec = frame / fps;
  const isFull = variant === "full_canvas";

  const svgW = 860;
  const svgH = isFull ? 480 : 285;

  const actorA = (mechanism.actor_a || "Component A").trim();
  const actorB = (mechanism.actor_b || "").trim();
  const outcome = (mechanism.result || "Outcome").trim();

  const renderScientificDiagram = () => {
    const k = mechanism.kind;
    const cx = svgW / 2;
    const cy = svgH / 2;
    const scaleY = isFull ? 1.25 : 1;

    switch (k) {
      case "electron_transfer":
      case "redox_reaction": {
        const travel = (tSec * 0.75) % 1;
        const ex = interpolate(travel, [0, 1], [235, 625]);
        const ey = cy - Math.sin(travel * Math.PI) * 95;
        return (
          <g>
            {/* Donor / Anode orbital */}
            <circle cx={210} cy={cy} r={66 * scaleY} fill="rgba(56,217,255,0.14)" stroke={theme.secondary} strokeWidth={4} />
            <circle cx={210} cy={cy} r={42 * scaleY} fill="none" stroke={theme.secondary} strokeDasharray="7 6" strokeWidth={2.5} opacity={0.65} />
            <SvgLabel x={210} y={cy - 4} text={actorA} fill="#FFFFFF" fontSize={20} maxWidth={118} />
            <text x={210} y={cy + 24} fill={theme.secondary} fontSize={16} fontWeight={700} textAnchor="middle">e⁻ Donor</text>

            {/* Curved redox vector path */}
            <path
              d={`M 235 ${cy - 30} Q ${cx} ${cy - 135} 625 ${cy - 30}`}
              fill="none"
              stroke={theme.primary}
              strokeWidth={4}
              strokeDasharray="10 8"
            />
            <polygon points={`630,${cy - 26} 610,${cy - 42} 618,${cy - 18}`} fill={theme.primary} />

            {/* Animated Electron packet */}
            <circle cx={ex} cy={ey} r={18} fill="#FFD633" stroke="#0B1221" strokeWidth={4} />
            <text x={ex} y={ey + 6} fill="#0B1221" fontSize={18} fontWeight={900} textAnchor="middle">e⁻</text>

            {/* Acceptor / Cathode orbital */}
            <circle cx={650} cy={cy} r={66 * scaleY} fill="rgba(255,132,42,0.16)" stroke="#FF842A" strokeWidth={4} />
            <SvgLabel x={650} y={cy - 4} text={actorB || "Acceptor"} fill="#FFFFFF" fontSize={20} maxWidth={118} />
            <text x={650} y={cy + 24} fill="#FFD633" fontSize={16} fontWeight={700} textAnchor="middle">Reduction</text>
          </g>
        );
      }

      case "magnetic_induction": {
        const wavePhase = (tSec * 1.4) % 1;
        const r1 = 38 + wavePhase * 70;
        const r2 = 38 + ((wavePhase + 0.5) % 1) * 70;
        const glowPulse = 0.55 + 0.45 * Math.sin(tSec * 5);
        return (
          <g>
            {/* Primary Copper Coil */}
            <rect x={125} y={cy - 68} width={150} height={136} rx={20} fill="rgba(255,132,42,0.16)" stroke="#FF842A" strokeWidth={3.5} />
            {[0, 1, 2, 3].map((row) => (
              <ellipse key={row} cx={200} cy={cy - 38 + row * 26} rx={50} ry={10} fill="none" stroke="#FFD633" strokeWidth={3.5} />
            ))}
            <SvgLabel x={200} y={cy + 94} text={actorA} fill="#FFD633" fontSize={18} maxWidth={165} />

            {/* Expanding Magnetic Flux Rings */}
            <circle cx={cx} cy={cy} r={r1} fill="none" stroke={theme.secondary} strokeWidth={3.5} opacity={Math.max(0.15, 1 - wavePhase)} strokeDasharray="8 6" />
            <circle cx={cx} cy={cy} r={r2} fill="none" stroke={theme.primary} strokeWidth={3} opacity={Math.max(0.15, 1 - ((wavePhase + 0.5) % 1))} />
            <text x={cx} y={cy - 6} fill="#7CF0FF" fontSize={19} fontWeight={900} textAnchor="middle">B-Flux</text>
            <text x={cx} y={cy + 18} fill="#E2E8F0" fontSize={15} fontWeight={700} textAnchor="middle">AC Field</text>

            {/* Induced Target / Eddy Loop */}
            <rect x={585} y={cy - 68} width={150} height={136} rx={20} fill={`rgba(56,217,255,${0.12 + glowPulse * 0.16})`} stroke={theme.secondary} strokeWidth={3.5} />
            <circle cx={660} cy={cy} r={40} fill="none" stroke="#FFD633" strokeWidth={4} strokeDasharray="10 6" opacity={glowPulse} />
            <SvgLabel x={660} y={cy + 6} text={actorB || "Target"} fill="#FFFFFF" fontSize={19} maxWidth={132} />
            <SvgLabel x={660} y={cy + 94} text={outcome} fill="#7DFFBD" fontSize={18} maxWidth={185} />
          </g>
        );
      }

      case "circuit_signal": {
        const packetX = interpolate((tSec * 0.95) % 1, [0, 1], [240, 620]);
        return (
          <g>
            {/* Source Node / Sensor */}
            <rect x={100} y={cy - 52} width={155} height={104} rx={16} fill="rgba(56,132,255,0.20)" stroke={theme.secondary} strokeWidth={3.5} />
            <SvgLabel x={177} y={cy + 6} text={actorA} fill="#FFFFFF" fontSize={19} maxWidth={138} />

            {/* PCB Bus Traces */}
            <line x1={255} y1={cy - 18} x2={605} y2={cy - 18} stroke={theme.primary} strokeWidth={4} />
            <line x1={255} y1={cy + 18} x2={605} y2={cy + 18} stroke={theme.secondary} strokeWidth={4} />

            {/* Moving Signal Pulses */}
            <rect x={packetX - 16} y={cy - 28} width={32} height={20} rx={6} fill="#FFD633" stroke="#0B1221" strokeWidth={2.5} />
            <rect x={860 - packetX - 16} y={cy + 8} width={32} height={20} rx={6} fill="#24C47C" stroke="#0B1221" strokeWidth={2.5} />

            {/* Logic IC / Receiver */}
            <rect x={605} y={cy - 60} width={160} height={120} rx={18} fill="rgba(139,92,246,0.22)" stroke="#C4B5FD" strokeWidth={3.5} />
            <SvgLabel x={685} y={cy - 4} text={actorB || "Controller"} fill="#FFFFFF" fontSize={19} maxWidth={142} />
            <SvgLabel x={685} y={cy + 24} text={outcome} fill="#7DFFBD" fontSize={16} fontWeight={700} maxWidth={144} />
          </g>
        );
      }

      case "optical_emission": {
        const pulse = (tSec * 1.1) % 1;
        const beamEnd = interpolate(pulse, [0, 1], [310, 610]);
        return (
          <g>
            {/* Emitter / LED */}
            <rect x={115} y={cy - 54} width={150} height={108} rx={18} fill="rgba(255,214,51,0.18)" stroke="#FFD633" strokeWidth={3.5} />
            <SvgLabel x={190} y={cy + 6} text={actorA} fill="#FFFFFF" fontSize={19} maxWidth={132} />

            {/* Photon rays */}
            {[-28, 0, 28].map((dy, idx) => (
              <g key={idx}>
                <line x1={270} y1={cy + dy} x2={590} y2={cy + dy} stroke={theme.secondary} strokeWidth={3} strokeDasharray="8 6" opacity={0.55} />
                <circle cx={beamEnd - idx * 35} cy={cy + dy} r={8} fill="#FFD633" />
              </g>
            ))}

            {/* Photodiode / Tissue Target */}
            <ellipse cx={660} cy={cy} rx={72} ry={66} fill="rgba(36,196,124,0.18)" stroke="#24C47C" strokeWidth={3.5} />
            <SvgLabel x={660} y={cy - 4} text={actorB || "Sensor"} fill="#FFFFFF" fontSize={19} maxWidth={128} />
            <SvgLabel x={660} y={cy + 24} text={outcome} fill="#7DFFBD" fontSize={16} fontWeight={700} maxWidth={128} />
          </g>
        );
      }

      case "receptor_binding": {
        const dock = interpolate(Math.sin(tSec * 2.4), [-1, 1], [0.15, 1]);
        const ligandX = interpolate(dock, [0, 1], [205, 440]);
        const pulse = dock > 0.8 ? (dock - 0.8) * 5 : 0;
        return (
          <g>
            {/* Cell Membrane Bilayer */}
            <rect x={455} y={30} width={38} height={svgH - 60} rx={18} fill="rgba(56,217,255,0.18)" stroke={theme.secondary} strokeWidth={3} />
            {/* Receptor Pocket Lock */}
            <path
              d={`M 455 ${cy - 72} L 540 ${cy - 72} L 540 ${cy - 34} L 490 ${cy - 34} L 490 ${cy + 34} L 540 ${cy + 34} L 540 ${cy + 72} L 455 ${cy + 72} Z`}
              fill={theme.primary}
              stroke="#FFFFFF"
              strokeWidth={3.5}
            />
            <SvgLabel x={500} y={cy + 98} text={actorB || "Receptor"} fill={theme.secondary} fontSize={18} maxWidth={185} />
            {/* Ligand Key */}
            <g transform={`translate(${ligandX}, ${cy})`}>
              <path d="M -88 -30 L 34 -30 L 34 -18 L 66 -18 L 66 18 L 34 18 L 34 30 L -88 30 Z" fill="#FFD633" stroke="#0B1221" strokeWidth={4} />
              <SvgLabel x={-26} y={6} text={actorA} fill="#0B1221" fontSize={16} fontWeight={900} maxWidth={108} />
            </g>
            {/* Signal cascade wave */}
            <circle cx={605} cy={cy} r={24 + pulse * 48} fill="none" stroke="#24C47C" strokeWidth={4} opacity={Math.max(0, 1 - pulse)} />
            <SvgLabel x={700} y={cy + 7} text={outcome} fill="#7DFFBD" fontSize={20} maxWidth={175} />
          </g>
        );
      }

      case "osmosis_membrane":
      case "membrane_transport": {
        const particles = [0, 1, 2, 3, 4].map((i) => {
          const p = (tSec * 0.55 + i * 0.2) % 1;
          const x = interpolate(p, [0, 1], [150, 700]);
          const y = cy + Math.sin(i * 1.9 + tSec * 3) * 52;
          return { x, y };
        });
        return (
          <g>
            <rect x={80} y={40} width={310} height={svgH - 80} rx={16} fill="rgba(56,217,255,0.08)" stroke="rgba(56,217,255,0.35)" strokeWidth={2} />
            <rect x={470} y={40} width={310} height={svgH - 80} rx={16} fill="rgba(255,196,28,0.10)" stroke="rgba(255,196,28,0.35)" strokeWidth={2} />
            {[0, 1, 2, 3, 4].map((row) => {
              const py = 54 + row * ((svgH - 108) / 4.2);
              if (row === 2) {
                return (
                  <g key={row}>
                    <rect x={408} y={py - 12} width={44} height={42} rx={8} fill="rgba(36,196,124,0.28)" stroke="#24C47C" strokeWidth={3} />
                  </g>
                );
              }
              return (
                <g key={row}>
                  <circle cx={420} cy={py} r={10} fill="#38D9FF" />
                  <circle cx={440} cy={py} r={10} fill="#38D9FF" />
                  <line x1={420} y1={py + 10} x2={420} y2={py + 22} stroke="#94A3B8" strokeWidth={2} />
                  <line x1={440} y1={py + 10} x2={440} y2={py + 22} stroke="#94A3B8" strokeWidth={2} />
                </g>
              );
            })}
            {particles.map((d, i) => (
              <g key={i} transform={`translate(${d.x}, ${d.y})`}>
                <circle cx={0} cy={0} r={12} fill="#EE425C" stroke="#FFFFFF" strokeWidth={2} />
                <circle cx={-12} cy={10} r={7} fill="#FFFFFF" />
                <circle cx={12} cy={10} r={7} fill="#FFFFFF" />
              </g>
            ))}
            <SvgLabel x={235} y={68} text={actorA} fill="#7CF0FF" fontSize={18} fontWeight={700} maxWidth={270} />
            <SvgLabel x={625} y={68} text={actorB || outcome} fill="#FFD633" fontSize={18} fontWeight={700} maxWidth={270} />
          </g>
        );
      }

      case "protein_cleavage": {
        const cutPos = interpolate((tSec * 0.45) % 1, [0, 1], [160, 680]);
        const nodes = [0, 1, 2, 3, 4, 5, 6];
        return (
          <g>
            {nodes.map((n, idx) => {
              const nx = 155 + n * 92;
              const separated = nx < cutPos - 15;
              const ny = cy + (separated ? -22 : 12) + Math.sin(tSec * 3 + n) * 8;
              const nextNx = nx + 92;
              return (
                <g key={n}>
                  {idx < nodes.length - 1 && Math.abs(nx + 46 - cutPos) > 40 && (
                    <line x1={nx} y1={ny} x2={nextNx} y2={cy + (nextNx < cutPos - 15 ? -22 : 12)} stroke="#94A3B8" strokeWidth={6} />
                  )}
                  <circle cx={nx} cy={ny} r={24} fill={separated ? "#24C47C" : theme.primary} stroke="#FFFFFF" strokeWidth={3} />
                  <text x={nx} y={ny + 6} fill="#FFFFFF" fontSize={16} fontWeight={800} textAnchor="middle">AA</text>
                </g>
              );
            })}
            {/* Protease Enzyme Wedge */}
            <g transform={`translate(${cutPos}, ${cy - 48})`}>
              <polygon points="-28,-22 28,-22 0,34" fill="#FFD633" stroke="#0B1221" strokeWidth={3.5} />
              <SvgLabel x={0} y={-32} text={actorB || "Enzyme"} fill="#FFD633" fontSize={18} maxWidth={170} />
            </g>
          </g>
        );
      }

      case "phase_transition":
      case "phase_thermal": {
        const heat = interpolate(Math.sin(tSec * 1.4), [-1, 1], [0.1, 1]);
        const particles = Array.from({ length: 10 }, (_, i) => {
          const baseX = 330 + (i % 5) * 82;
          const baseY = cy - 35 + Math.floor(i / 5) * 65;
          const amp = 10 + heat * 62;
          const px = baseX + Math.sin(tSec * (3 + heat * 6) + i * 1.7) * amp;
          const py = baseY + Math.cos(tSec * (3.5 + heat * 6) + i * 2.3) * amp * 0.85;
          return { px, py };
        });
        const thermH = 140 * heat;
        return (
          <g>
            {/* Thermometer */}
            <rect x={120} y={cy - 90} width={34} height={155} rx={17} fill="#0F172A" stroke="#FFFFFF" strokeWidth={3} />
            <rect x={127} y={cy + 60 - thermH} width={20} height={thermH} rx={10} fill="#EE425C" />
            <circle cx={137} cy={cy + 78} r={26} fill="#EE425C" stroke="#FFFFFF" strokeWidth={3} />
            <text x={137} y={cy - 105} fill="#FFD633" fontSize={18} fontWeight={800} textAnchor="middle">ΔT / Heat</text>

            {/* Expanding Particles Box */}
            <rect x={245} y={35} width={520} height={svgH - 70} rx={20} fill="rgba(255,132,42,0.10)" stroke={theme.primary} strokeWidth={3} />
            {particles.map((p, i) => (
              <circle key={i} cx={p.px} cy={p.py} r={14} fill={heat > 0.6 ? "#FF842A" : "#38D9FF"} stroke="#FFFFFF" strokeWidth={2.5} />
            ))}
            <text x={505} y={svgH - 46} fill="#E2E8F0" fontSize={17} fontWeight={700} textAnchor="middle">{actorA} → {outcome}</text>
          </g>
        );
      }

      case "surface_surfactant": {
        const lift = interpolate(Math.sin(tSec * 1.6), [-1, 1], [0, -52]);
        const angleList = Array.from({ length: 10 }, (_, i) => (i / 10) * Math.PI * 2 + tSec * 0.4);
        return (
          <g>
            <line x1={120} y1={cy + 82} x2={740} y2={cy + 82} stroke="#94A3B8" strokeWidth={5} />
            <g transform={`translate(${cx}, ${cy + 12 + lift})`}>
              <circle cx={0} cy={0} r={46} fill="#FFD633" stroke="#FF842A" strokeWidth={4} />
              <SvgLabel x={0} y={5} text={actorA} fill="#0B1221" fontSize={16} fontWeight={900} maxWidth={80} />
              {angleList.map((ang, idx) => {
                const hx = Math.cos(ang) * 86;
                const hy = Math.sin(ang) * 86;
                const tx = Math.cos(ang) * 52;
                const ty = Math.sin(ang) * 52;
                return (
                  <g key={idx}>
                    <line x1={tx} y1={ty} x2={hx} y2={hy} stroke="#38D9FF" strokeWidth={3.5} />
                    <circle cx={hx} cy={hy} r={11} fill="#38D9FF" stroke="#FFFFFF" strokeWidth={2} />
                  </g>
                );
              })}
            </g>
            <SvgLabel x={195} y={cy - 70} text={actorB || "Polar Shell"} fill="#7CF0FF" fontSize={18} fontWeight={700} maxWidth={220} />
          </g>
        );
      }

      case "acid_base_bubble": {
        const bubbles = [0, 1, 2, 3, 4, 5].map((i) => {
          const p = (tSec * 0.65 + i * 0.17) % 1;
          return {
            x: cx - 130 + (i % 5) * 65 + Math.sin(tSec * 4 + i) * 10,
            y: interpolate(p, [0, 1], [cy + 75, 48]),
            r: 10 + (i % 3) * 5,
          };
        });
        return (
          <g>
            <rect x={210} y={cy + 40} width={440} height={66} rx={12} fill="rgba(56,217,255,0.22)" stroke={theme.secondary} strokeWidth={3} />
            <text x={cx} y={cy + 80} fill="#FFFFFF" fontSize={20} fontWeight={800} textAnchor="middle">{actorA}{actorB ? ` + ${actorB}` : ""}</text>
            {bubbles.map((b, i) => (
              <circle key={i} cx={b.x} cy={b.y} r={b.r} fill="rgba(124,240,255,0.38)" stroke="#FFFFFF" strokeWidth={2.5} />
            ))}
            <SvgLabel x={cx + 215} y={85} text={`${outcome} ↑`} fill="#FFD633" fontSize={19} maxWidth={230} />
          </g>
        );
      }

      case "crystal_lattice": {
        const disrupt = interpolate(Math.sin(tSec * 1.5), [-1, 1], [0, 18]);
        const pts: Array<{ x: number; y: number }> = [];
        for (let r = -1; r <= 1; r++) {
          for (let c = -2; c <= 2; c++) {
            pts.push({
              x: cx + c * 82 + (r % 2) * 20 + (c === 0 ? disrupt : 0),
              y: cy + r * 62 + (r === 0 ? -disrupt * 0.6 : 0),
            });
          }
        }
        return (
          <g>
            {pts.map((pt, i) => (
              <g key={i}>
                {i % 5 !== 4 && (
                  <line x1={pt.x} y1={pt.y} x2={pts[i + 1].x} y2={pts[i + 1].y} stroke={theme.secondary} strokeWidth={2.5} opacity={0.65} />
                )}
                <circle cx={pt.x} cy={pt.y} r={16} fill={i % 2 === 0 ? theme.primary : "#FFD633"} stroke="#FFFFFF" strokeWidth={2.5} />
              </g>
            ))}
            <text x={cx} y={svgH - 28} fill="#E2E8F0" fontSize={18} fontWeight={800} textAnchor="middle">{actorA}{actorB ? ` ↔ ${actorB}` : ""}</text>
          </g>
        );
      }

      case "force_wave": {
        const pts = Array.from({ length: 42 }, (_, i) => {
          const x = 110 + i * 15.5;
          const y = cy + Math.sin(i * 0.42 - tSec * 6.5) * 58;
          return `${x},${y}`;
        }).join(" ");
        return (
          <g>
            <line x1={100} y1={cy} x2={760} y2={cy} stroke="rgba(255,255,255,0.28)" strokeDasharray="6 6" strokeWidth={2} />
            <polyline fill="none" stroke={theme.secondary} strokeWidth={6} strokeLinecap="round" points={pts} />
            <text x={cx} y={48} fill="#FFD633" fontSize={20} fontWeight={800} textAnchor="middle">Oscillation & Energy Transfer (λ)</text>
            <text x={cx} y={svgH - 28} fill="#E2E8F0" fontSize={18} fontWeight={700} textAnchor="middle">{actorA}{actorB ? ` → ${actorB}` : ""}</text>
          </g>
        );
      }

      case "math_geometry": {
        const blob = `${mechanism.title} ${actorA} ${actorB} ${outcome} ${mechanism.mechanism_note || ""}`;
        const isProbOrGrowth = PROBABILITY_GROWTH_RE.test(blob);

        if (isProbOrGrowth) {
          const sweep = interpolate(enter, [0, 1], [0.15, 1]);
          const maxSteps = 28;
          const baseX = 165;
          const plotW = 530;
          const baseY = cy + 78;
          const plotH = 148;
          const curvePts: string[] = [];
          let dotX = baseX;
          let dotY = baseY;
          for (let i = 0; i <= maxSteps; i++) {
            const norm = (i / maxSteps) * sweep;
            const px = baseX + norm * plotW;
            const py = baseY - Math.pow(norm, 2.2) * plotH;
            curvePts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
            dotX = px;
            dotY = py;
          }
          const areaPts = `${baseX},${baseY} ${curvePts.join(" ")} ${dotX.toFixed(1)},${baseY}`;
          const markerPulse = 10 + Math.sin(tSec * 5) * 3;
          return (
            <g>
              {/* Grid & Axes */}
              <line x1={baseX} y1={baseY} x2={baseX + plotW + 25} y2={baseY} stroke="rgba(255,255,255,0.45)" strokeWidth={3} />
              <line x1={baseX} y1={baseY + 12} x2={baseX} y2={baseY - plotH - 34} stroke="rgba(255,255,255,0.45)" strokeWidth={3} />
              <line x1={baseX} y1={baseY - plotH * 0.5} x2={baseX + plotW} y2={baseY - plotH * 0.5} stroke="rgba(255,214,51,0.32)" strokeDasharray="7 6" strokeWidth={2} />
              {/* Exponential / Non-linear Curve */}
              <polygon points={areaPts} fill="rgba(139,92,246,0.22)" />
              <polyline fill="none" stroke="#FFD633" strokeWidth={5.5} strokeLinecap="round" points={curvePts.join(" ")} />
              <circle cx={dotX} cy={dotY} r={markerPulse} fill="#38D9FF" stroke="#FFFFFF" strokeWidth={3} />
              <SvgLabel x={baseX + 14} y={baseY - plotH - 12} text={outcome} fill="#C4B5FD" fontSize={18} maxWidth={360} textAnchor="start" />
              <text x={cx + 20} y={baseY + 32} fill="#E2E8F0" fontSize={18} fontWeight={700} textAnchor="middle">{actorA}{actorB ? ` vs ${actorB}` : ""}</text>
            </g>
          );
        }

        const sweep = interpolate(enter, [0, 1], [0, 1]);
        const hexPts = Array.from({ length: 6 }, (_, i) => {
          const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
          return `${cx + Math.cos(a) * 86 * sweep},${cy + Math.sin(a) * 86 * sweep}`;
        }).join(" ");
        return (
          <g>
            <line x1={140} y1={cy + 85} x2={720} y2={cy + 85} stroke="rgba(255,255,255,0.35)" strokeWidth={2.5} />
            <line x1={170} y1={35} x2={170} y2={cy + 95} stroke="rgba(255,255,255,0.35)" strokeWidth={2.5} />
            <polygon points={hexPts} fill="rgba(139,92,246,0.26)" stroke="#FFD633" strokeWidth={4.5} />
            <text x={cx} y={cy + 8} fill="#FFFFFF" fontSize={23} fontWeight={900} textAnchor="middle">
              {mechanism.condition_badge || outcome || "120° Optimal"}
            </text>
          </g>
        );
      }

      case "mechanical_stress":
      case "polymer_crosslink": {
        const bend = Math.sin(tSec * 2.5) * 24;
        return (
          <g>
            <path d={`M 140 ${cy - 30} Q ${cx} ${cy - 30 + bend} 720 ${cy - 30}`} fill="none" stroke={theme.secondary} strokeWidth={7} />
            <path d={`M 140 ${cy + 40} Q ${cx} ${cy + 40 + bend} 720 ${cy + 40}`} fill="none" stroke={theme.primary} strokeWidth={7} />
            {[260, 430, 600].map((bx, i) => (
              <line key={i} x1={bx} y1={cy - 30 + bend * 0.7} x2={bx} y2={cy + 40 + bend * 0.7} stroke="#FFD633" strokeWidth={5} strokeDasharray="6 4" />
            ))}
            <text x={cx} y={svgH - 28} fill="#E2E8F0" fontSize={18} fontWeight={700} textAnchor="middle">{actorA}{actorB ? ` × ${actorB}` : ""}</text>
          </g>
        );
      }

      case "micro_structure_callout": {
        const zoomR = 66 * scaleY + Math.sin(tSec * 2) * 4;
        return (
          <g>
            {/* Surface Base Plate */}
            <rect x={115} y={cy + 40} width={630} height={36} rx={10} fill="rgba(56,217,255,0.2)" stroke={theme.secondary} strokeWidth={2.5} />
            {/* Microscopic Surface Peaks */}
            <polyline
              fill="none"
              stroke="#FFD633"
              strokeWidth={4}
              points={`130,${cy + 40} 185,${cy + 16} 235,${cy + 40} 290,${cy + 14} 340,${cy + 40} 395,${cy + 16} 450,${cy + 40} 505,${cy + 12} 560,${cy + 40} 615,${cy + 18} 670,${cy + 40} 720,${cy + 20}`}
            />
            {/* Magnifier Lens */}
            <circle cx={cx} cy={cy - 18} r={zoomR} fill="rgba(15,23,42,0.72)" stroke={theme.secondary} strokeWidth={4} />
            <SvgLabel x={cx} y={cy - 24} text={actorA} fill="#FFFFFF" fontSize={19} maxWidth={118} />
            <SvgLabel x={cx} y={cy + 6} text={actorB || outcome} fill="#7DFFBD" fontSize={16} fontWeight={700} maxWidth={118} />
          </g>
        );
      }

      case "highlight_stat":
      case "stat_highlight":
      case "minimal_formula_badge": {
        const pop = spring({ frame, fps, config: { damping: 12, stiffness: 150 } });
        const subLine =
          actorA.toLowerCase() === outcome.toLowerCase() && !actorB
            ? mechanism.caption || mechanism.mechanism_note || ""
            : `${actorA}${actorB ? ` + ${actorB}` : ""}`;
        return (
          <g transform={`scale(${0.92 + 0.08 * pop})`} style={{ transformOrigin: `${cx}px ${cy}px` }}>
            <rect x={140} y={cy - 76} width={580} height={152} rx={26} fill="rgba(15,23,42,0.75)" stroke="#FFD633" strokeWidth={4} />
            <text x={cx} y={subLine ? cy - 10 : cy + 10} fill="#FFD633" fontSize={36} fontWeight={900} textAnchor="middle">
              {outcome}
            </text>
            {subLine ? (
              <text x={cx} y={cy + 36} fill="#E2E8F0" fontSize={22} fontWeight={700} textAnchor="middle">
                {subLine}
              </text>
            ) : null}
          </g>
        );
      }

      case "concept_comparison": {
        return (
          <g>
            <rect x={95} y={cy - 74} width={295} height={148} rx={22} fill="rgba(56,217,255,0.16)" stroke={theme.secondary} strokeWidth={3.5} />
            <SvgLabel x={242} y={cy - 8} text={actorA} fill="#FFFFFF" fontSize={23} maxWidth={265} />
            <text x={242} y={cy + 30} fill="#7CF0FF" fontSize={18} fontWeight={700} textAnchor="middle">Side A</text>

            <text x={cx} y={cy + 10} fill="#FFD633" fontSize={30} fontWeight={900} textAnchor="middle">VS</text>

            <rect x={470} y={cy - 74} width={295} height={148} rx={22} fill="rgba(255,132,42,0.18)" stroke="#FF842A" strokeWidth={3.5} />
            <SvgLabel x={617} y={cy - 8} text={actorB || outcome} fill="#FFFFFF" fontSize={23} maxWidth={265} />
            <text x={617} y={cy + 30} fill="#FFD633" fontSize={18} fontWeight={700} textAnchor="middle">Side B</text>
          </g>
        );
      }

      case "molecular_reaction":
      case "process_flow":
      case "three_step_flow":
      default: {
        const pulseX = interpolate((tSec * 0.85) % 1, [0, 1], [235, 625]);
        return (
          <g>
            <rect x={75} y={cy - 54} width={205} height={108} rx={20} fill="rgba(56,132,255,0.22)" stroke={theme.secondary} strokeWidth={3.5} />
            <SvgLabel x={177} y={cy + 7} text={actorA} fill="#FFFFFF" fontSize={19} maxWidth={180} />

            <line x1={290} y1={cy} x2={345} y2={cy} stroke="#FFD633" strokeWidth={4} />
            <rect x={350} y={cy - 54} width={175} height={108} rx={20} fill="rgba(139,92,246,0.24)" stroke="#C4B5FD" strokeWidth={3.5} />
            <SvgLabel x={437} y={cy + 7} text={actorB || "Stage 2"} fill="#FFFFFF" fontSize={18} maxWidth={155} />

            <line x1={535} y1={cy} x2={585} y2={cy} stroke="#24C47C" strokeWidth={4} />
            <rect x={590} y={cy - 54} width={205} height={108} rx={20} fill="rgba(36,196,124,0.24)" stroke="#24C47C" strokeWidth={3.5} />
            <SvgLabel x={692} y={cy + 7} text={outcome} fill="#7DFFBD" fontSize={19} maxWidth={180} />

            <circle cx={pulseX} cy={cy - 68} r={8} fill="#FFD633" />
          </g>
        );
      }
    }
  };

  const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
  const payoffSpring = spring({
    frame: Math.max(0, frame - 8),
    fps,
    config: { damping: 12, stiffness: 150, mass: 0.7 },
  });
  const uid = `m_${(mechanism.kind || "flow").replace(/[^a-zA-Z0-9]/g, "")}`;

  return (
    <div
      style={{
        position: "absolute",
        left: 48,
        right: 112,
        top: isFull ? 280 : 285,
        transform: `translateY(${interpolate(enter, [0, 1], [24, 0])}px)`,
        opacity: clamp01(enter * 1.15),
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 10,
        pointerEvents: "none",
      }}
    >
      {/* Style 1 Frameless Floating Header Pills */}
      <div
        style={{
          width: "100%",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
        }}
      >
        <div
          style={{
            background: "rgba(7, 16, 32, 0.78)",
            backdropFilter: "blur(8px)",
            border: `2px solid ${theme.secondary}`,
            boxShadow: `0 0 22px ${theme.glow}`,
            color: "#FFFFFF",
            fontSize: 22,
            fontWeight: 900,
            lineHeight: 1.15,
            padding: "8px 20px",
            borderRadius: 999,
            letterSpacing: 0.5,
            maxWidth: "100%",
          }}
        >
          {mechanism.title}
        </div>
        {mechanism.condition_badge ? (
          <div
            style={{
              background: "rgba(255, 214, 51, 0.16)",
              backdropFilter: "blur(6px)",
              border: "2px solid #FFD633",
              color: "#FFD633",
              fontSize: 20,
              fontWeight: 900,
              padding: "7px 16px",
              borderRadius: 999,
              whiteSpace: "nowrap",
            }}
          >
            {mechanism.condition_badge}
          </div>
        ) : null}
      </div>

      {/* Wide Frameless SVG Full Motion Graphics Stage */}
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        style={{ width: "100%", height: isFull ? 560 : 490, overflow: "visible" }}
      >
        <defs>
          <filter id={`${uid}_glowStrong`} x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="11" result="b1" />
            <feMerge>
              <feMergeNode in="b1" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id={`${uid}_glowSoft`} x="-45%" y="-45%" width="190%" height="190%">
            <feGaussianBlur stdDeviation="5.5" result="b1" />
            <feMerge>
              <feMergeNode in="b1" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <radialGradient id={`${uid}_sphereCool`} cx="34%" cy="30%" r="72%">
            <stop offset="0%" stopColor="#E0F2FE" />
            <stop offset="42%" stopColor={theme.primary} />
            <stop offset="100%" stopColor="#0F172A" />
          </radialGradient>
          <radialGradient id={`${uid}_sphereWarm`} cx="34%" cy="30%" r="72%">
            <stop offset="0%" stopColor="#FED7AA" />
            <stop offset="48%" stopColor="#EA580C" />
            <stop offset="100%" stopColor="#7C2D12" />
          </radialGradient>
          <radialGradient id={`${uid}_sphereGreen`} cx="34%" cy="30%" r="72%">
            <stop offset="0%" stopColor="#BBF7D0" />
            <stop offset="48%" stopColor="#16A34A" />
            <stop offset="100%" stopColor="#064E3B" />
          </radialGradient>
          <radialGradient id={`${uid}_sphereAccent`} cx="34%" cy="30%" r="72%">
            <stop offset="0%" stopColor="#DDD6FE" />
            <stop offset="48%" stopColor="#7C3AED" />
            <stop offset="100%" stopColor="#1E1B4B" />
          </radialGradient>
          <radialGradient id={`${uid}_elecCore`} cx="40%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="45%" stopColor="#FFD633" />
            <stop offset="100%" stopColor="#F59E0B" />
          </radialGradient>
          <linearGradient id={`${uid}_beamGrad`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={theme.secondary} />
            <stop offset="50%" stopColor="#FFD633" />
            <stop offset="100%" stopColor="#FF842A" />
          </linearGradient>
        </defs>
        {renderScientificDiagram()}
      </svg>

      {/* Floating Payoff Pill — stays comfortably above bottom: 460 karaoke captions */}
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          flexWrap: "wrap",
          gap: "6px 14px",
          background: "rgba(9, 15, 29, 0.80)",
          backdropFilter: "blur(8px)",
          border: "2px solid #FFD633",
          boxShadow: "0 12px 28px rgba(0,0,0,0.45), 0 0 18px rgba(255,214,51,0.22)",
          borderRadius: 999,
          padding: "10px 24px",
          maxWidth: "100%",
          transform: `scale(${0.86 + 0.14 * clamp01(payoffSpring)})`,
          opacity: clamp01(enter * 0.4 + payoffSpring * 0.7),
        }}
      >
        {(mechanism.caption || mechanism.mechanism_note) ? (
          <span style={{ color: "#E2E8F0", fontSize: 20, fontWeight: 700, textAlign: "center" }}>
            {mechanism.caption || mechanism.mechanism_note}
          </span>
        ) : null}
        <span style={{ color: "#FFD633", fontSize: 22, fontWeight: 900, textAlign: "center" }}>
          → {outcome}
        </span>
      </div>
    </div>
  );
};
