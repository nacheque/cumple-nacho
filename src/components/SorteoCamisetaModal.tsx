import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckSquare,
  Gift,
  Plus,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { Player } from '../types/tournament';

interface SorteoCamisetaModalProps {
  isOpen: boolean;
  onClose: () => void;
  players: Player[];
}

interface WheelParticipant {
  id: string;
  alias: string;
  avatar: string;
  isManual?: boolean;
}

const WHEEL_PALETTE = [
  { bg: '#264E28', text: '#FFFFFF' }, // Verde yerba
  { bg: '#C89D3C', text: '#231A12' }, // Dorado
  { bg: '#4A7C59', text: '#FFFFFF' }, // Verde oliva
  { bg: '#F8F5EE', text: '#231A12' }, // Crema
] as const;

const CONFETTI_COLORS = ['#264E28', '#4A7C59', '#C89D3C', '#F8F5EE', '#FFFFFF'];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeSector(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number
): string {
  const start = polarToCartesian(cx, cy, r, startDeg);
  const end = polarToCartesian(cx, cy, r, endDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return [
    `M ${cx} ${cy}`,
    `L ${start.x.toFixed(3)} ${start.y.toFixed(3)}`,
    `A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(3)} ${end.y.toFixed(3)}`,
    'Z',
  ].join(' ');
}

function getSliceColors(index: number, total: number) {
  // Evita que el último sector repita el color del primero (#264E28)
  if (total > 1 && index === total - 1 && index % WHEEL_PALETTE.length === 0) {
    return WHEEL_PALETTE[2];
  }
  return WHEEL_PALETTE[index % WHEEL_PALETTE.length];
}

export const SorteoCamisetaModal: React.FC<SorteoCamisetaModalProps> = ({
  isOpen,
  onClose,
  players,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [manualGuests, setManualGuests] = useState<WheelParticipant[]>([]);
  const [manualName, setManualName] = useState('');
  const [rotationDeg, setRotationDeg] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [winner, setWinner] = useState<WheelParticipant | null>(null);

  const spinTimeoutRef = useRef<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const initializedRef = useRef(false);

  // Sincronizar seleccionados por defecto al abrir o cuando entran jugadores nuevos
  useEffect(() => {
    if (!isOpen) return;
    if (!initializedRef.current) {
      setSelectedIds(players.map((p) => p.id));
      initializedRef.current = true;
    } else {
      setSelectedIds((prev) => {
        const validIds = new Set(players.map((p) => p.id));
        const kept = prev.filter((id) => validIds.has(id));
        const newPlayers = players
          .filter((p) => !prev.includes(p.id))
          .map((p) => p.id);
        return kept.length === 0 && prev.length === 0
          ? []
          : [...kept, ...newPlayers];
      });
    }
  }, [isOpen, players]);

  // Limpiar timer al desmontar o cerrar
  useEffect(() => {
    return () => {
      if (spinTimeoutRef.current !== null) {
        window.clearTimeout(spinTimeoutRef.current);
      }
    };
  }, []);

  // Confeti animado cuando aparece el ganador
  useEffect(() => {
    if (!isOpen || !winner) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const particles = Array.from({ length: 90 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * -canvas.height * 0.6,
      w: 6 + Math.random() * 6,
      h: 7 + Math.random() * 7,
      vx: -1.5 + Math.random() * 3,
      vy: 2.2 + Math.random() * 3.2,
      rot: Math.random() * Math.PI * 2,
      vRot: -0.09 + Math.random() * 0.18,
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
    }));

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;
        if (p.y > canvas.height + 20) {
          p.y = -20;
          p.x = Math.random() * canvas.width;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [isOpen, winner]);

  const activeParticipants = useMemo<WheelParticipant[]>(() => {
    const selectedSet = new Set(selectedIds);
    const registered = players
      .filter((p) => selectedSet.has(p.id))
      .map((p) => ({
        id: p.id,
        alias: p.alias,
        avatar: p.avatar,
      }));
    const extras = manualGuests.filter((g) => selectedSet.has(g.id));
    return [...registered, ...extras];
  }, [players, manualGuests, selectedIds]);

  if (!isOpen) return null;

  const toggleParticipant = (id: string) => {
    if (isSpinning) return;
    setWinner(null);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (isSpinning) return;
    setWinner(null);
    setSelectedIds([
      ...players.map((p) => p.id),
      ...manualGuests.map((g) => g.id),
    ]);
  };

  const handleDeselectAll = () => {
    if (isSpinning) return;
    setWinner(null);
    setSelectedIds([]);
  };

  const handleAddManualGuest = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSpinning) return;
    const trimmed = manualName.trim();
    if (!trimmed) return;

    const newGuest: WheelParticipant = {
      id: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      alias: trimmed.slice(0, 24),
      avatar: '🎁',
      isManual: true,
    };
    setManualGuests((prev) => [...prev, newGuest]);
    setSelectedIds((prev) => [...prev, newGuest.id]);
    setManualName('');
    setWinner(null);
  };

  const handleRemoveManualGuest = (id: string) => {
    if (isSpinning) return;
    setManualGuests((prev) => prev.filter((g) => g.id !== id));
    setSelectedIds((prev) => prev.filter((sid) => sid !== id));
    setWinner(null);
  };

  const handleSpin = () => {
    if (isSpinning || activeParticipants.length < 2) return;

    setWinner(null);
    setIsSpinning(true);

    const total = activeParticipants.length;
    const winnerIndex = Math.floor(Math.random() * total);
    const chosenWinner = activeParticipants[winnerIndex];

    const sliceAngle = 360 / total;
    // Pequeña variación aleatoria dentro de la porción ganadora (máx ±25% del ancho)
    const jitterDeg = (Math.random() - 0.5) * sliceAngle * 0.5;
    const centerOffsetDeg = (winnerIndex + 0.5) * sliceAngle + jitterDeg;
    const targetMod = ((360 - (centerOffsetDeg % 360)) + 360) % 360;
    const currentMod = ((rotationDeg % 360) + 360) % 360;

    let delta = targetMod - currentMod;
    if (delta < 0) delta += 360;

    const extraSpins = (6 + Math.floor(Math.random() * 3)) * 360;
    const nextRotation = rotationDeg + extraSpins + delta;
    setRotationDeg(nextRotation);

    if (spinTimeoutRef.current !== null) {
      window.clearTimeout(spinTimeoutRef.current);
    }

    spinTimeoutRef.current = window.setTimeout(() => {
      setIsSpinning(false);
      setWinner(chosenWinner);
    }, 4550);
  };

  const handleResetSpin = () => {
    if (isSpinning) return;
    setWinner(null);
  };

  const allCombinedList: WheelParticipant[] = [
    ...players.map((p) => ({ id: p.id, alias: p.alias, avatar: p.avatar })),
    ...manualGuests,
  ];

  const wheelSize = 310;
  const center = wheelSize / 2;
  const radius = wheelSize / 2 - 8;
  const sliceCount = activeParticipants.length;
  const sliceAngle = sliceCount > 0 ? 360 / sliceCount : 360;

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center p-0 sm:p-4">
      {winner && (
        <canvas
          ref={canvasRef}
          className="pointer-events-none fixed inset-0 z-[70] h-full w-full"
        />
      )}

      <div className="relative z-[65] max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl sm:rounded-3xl border-2 border-[#264E28] bg-[#F8F5EE] shadow-2xl">
        {/* Cabecera del Modal */}
        <div className="sticky top-0 z-20 flex items-center justify-between border-b-2 border-[#264E28]/20 bg-[#F8F5EE]/95 px-5 py-3.5 backdrop-blur-sm">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#264E28] bg-[#264E28] text-[#F8F5EE]">
              <Gift className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-[#231A12]">
                Sorteo de Camiseta
              </h3>
              <p className="text-[11px] font-semibold text-[#4A7C59]">
                Ruleta en vivo • {activeParticipants.length} participantes en juego
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isSpinning}
            onClick={onClose}
            aria-label="Cerrar sorteo"
            className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#264E28]/30 bg-white text-[#231A12] hover:border-[#264E28] disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-5">
          {/* Ruleta SVG + Puntero */}
          <div className="flex flex-col items-center rounded-3xl border-2 border-[#264E28] bg-white p-5 shadow-card">
            <div className="relative flex items-center justify-center">
              {/* Puntero fijo superior */}
              <div
                aria-hidden="true"
                className="absolute -top-3 left-1/2 z-10 -translate-x-1/2 drop-shadow-md"
              >
                <svg width="32" height="32" viewBox="0 0 32 32">
                  <path
                    d="M16 30 L4 6 Q16 2 28 6 Z"
                    fill="#C89D3C"
                    stroke="#264E28"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              {sliceCount < 2 ? (
                <div className="flex h-[270px] w-[270px] flex-col items-center justify-center rounded-full border-4 border-dashed border-[#264E28]/40 bg-[#F8F5EE] p-6 text-center">
                  <Sparkles className="mb-2 h-8 w-8 text-[#C89D3C]" />
                  <p className="font-display text-base font-bold text-[#231A12]">
                    {sliceCount === 0
                      ? 'Sin participantes'
                      : `Solo ${activeParticipants[0].alias}`}
                  </p>
                  <p className="mt-1 text-xs text-[#4A7C59]">
                    Seleccioná al menos 2 cebadores abajo para girar la ruleta.
                  </p>
                </div>
              ) : (
                <div className="relative rounded-full border-4 border-[#264E28] bg-[#264E28] p-1 shadow-lg">
                  <svg
                    width={wheelSize}
                    height={wheelSize}
                    viewBox={`0 0 ${wheelSize} ${wheelSize}`}
                    className="block h-[270px] w-[270px] sm:h-[310px] sm:w-[310px]"
                    style={{
                      transform: `rotate(${rotationDeg}deg)`,
                      transition: isSpinning
                        ? 'transform 4.5s cubic-bezier(0.12, 0.8, 0.14, 1)'
                        : 'none',
                    }}
                  >
                    {activeParticipants.map((participant, idx) => {
                      const startDeg = idx * sliceAngle - 90;
                      const endDeg = (idx + 1) * sliceAngle - 90;
                      const midDeg = (startDeg + endDeg) / 2;
                      const colors = getSliceColors(idx, sliceCount);

                      const textRadius = radius * 0.62;
                      const label =
                        participant.alias.length > 11
                          ? `${participant.alias.slice(0, 10)}…`
                          : participant.alias;
                      const fontSize =
                        sliceCount > 12 ? 9 : sliceCount > 8 ? 10.5 : 12;

                      return (
                        <g key={participant.id}>
                          <path
                            d={describeSector(center, center, radius, startDeg, endDeg)}
                            fill={colors.bg}
                            stroke="#264E28"
                            strokeWidth="1.5"
                          />
                          <g
                            transform={`translate(${center}, ${center}) rotate(${midDeg})`}
                          >
                            <text
                              x={textRadius}
                              y="0"
                              fill={colors.text}
                              fontSize={fontSize}
                              fontWeight="800"
                              textAnchor="middle"
                              dominantBaseline="central"
                              style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
                            >
                              {participant.avatar} {label}
                            </text>
                          </g>
                        </g>
                      );
                    })}

                    {/* Centro decorativo */}
                    <circle
                      cx={center}
                      cy={center}
                      r="22"
                      fill="#F8F5EE"
                      stroke="#264E28"
                      strokeWidth="3"
                    />
                    <text
                      x={center}
                      y={center + 1}
                      fontSize="18"
                      textAnchor="middle"
                      dominantBaseline="central"
                    >
                      🧉
                    </text>
                  </svg>
                </div>
              )}
            </div>

            {/* Cartel festivo del ganador o botón de girar */}
            {winner ? (
              <div className="mt-5 w-full rounded-3xl border-2 border-[#C89D3C] bg-[#F8F5EE] p-4 text-center shadow-sm animate-pop-in">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#264E28] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#F8F5EE]">
                  <Trophy className="h-3.5 w-3.5 text-[#C89D3C]" />
                  ¡Ganador de la Camiseta!
                </div>
                <div className="mt-2 text-4xl">{winner.avatar}</div>
                <p className="mt-1 font-display text-2xl font-extrabold text-[#264E28]">
                  {winner.alias}
                </p>
                <p className="mt-0.5 text-xs font-semibold text-[#4A7C59]">
                  ¡Aplauso matero y entrega de premio!
                </p>

                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleResetSpin}
                    className="btn-tactile flex items-center justify-center gap-1.5 rounded-2xl border-2 border-[#264E28] bg-white px-3 py-2.5 text-xs font-extrabold text-[#264E28] hover:bg-[#F8F5EE]"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Volver a sortear
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="btn-tactile flex items-center justify-center gap-1.5 rounded-2xl bg-[#264E28] px-3 py-2.5 text-xs font-extrabold text-white shadow-stamp hover:bg-[#4A7C59]"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={isSpinning || sliceCount < 2}
                onClick={handleSpin}
                className="btn-tactile mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#264E28] px-5 py-3.5 text-base font-extrabold text-[#F8F5EE] shadow-stamp transition hover:bg-[#4A7C59] disabled:opacity-50"
              >
                <Sparkles className="h-5 w-5 text-[#C89D3C]" />
                <span>{isSpinning ? 'Girando ruleta...' : 'Girar Ruleta'}</span>
              </button>
            )}
          </div>

          {/* Selección de participantes */}
          <div className="rounded-3xl border-2 border-[#264E28]/30 bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-display text-base font-bold text-[#231A12]">
                Participantes ({activeParticipants.length}/{allCombinedList.length})
              </h4>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isSpinning}
                  onClick={handleSelectAll}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#264E28]/30 bg-[#F8F5EE] px-2.5 py-1 text-[11px] font-bold text-[#264E28] hover:border-[#264E28] disabled:opacity-50"
                >
                  <CheckSquare className="h-3 w-3" />
                  Seleccionar todos
                </button>
                <button
                  type="button"
                  disabled={isSpinning}
                  onClick={handleDeselectAll}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#264E28]/30 bg-[#F8F5EE] px-2.5 py-1 text-[11px] font-bold text-[#231A12] hover:border-[#264E28] disabled:opacity-50"
                >
                  <Square className="h-3 w-3" />
                  Deseleccionar todos
                </button>
              </div>
            </div>

            {/* Agregar invitado extra manualmente */}
            <form onSubmit={handleAddManualGuest} className="flex gap-2">
              <input
                type="text"
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                disabled={isSpinning}
                maxLength={24}
                placeholder="Sumar invitado no registrado..."
                className="flex-1 rounded-xl border-2 border-[#264E28]/25 bg-[#F8F5EE]/70 px-3 py-2 text-xs font-semibold text-[#231A12] placeholder:text-[#4A7C59]/60 focus:border-[#264E28] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={isSpinning || !manualName.trim()}
                className="btn-tactile inline-flex items-center gap-1 rounded-xl bg-[#C89D3C] px-3 py-2 text-xs font-extrabold text-[#231A12] hover:opacity-90 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Agregar
              </button>
            </form>

            {/* Checkboxes de jugadores */}
            {allCombinedList.length === 0 ? (
              <p className="py-3 text-center text-xs text-[#4A7C59]">
                Todavía no hay jugadores registrados. Sumá invitados manualmente arriba.
              </p>
            ) : (
              <div className="grid max-h-48 grid-cols-2 gap-2 overflow-y-auto pr-1">
                {allCombinedList.map((item) => {
                  const checked = selectedIds.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between gap-1.5 rounded-xl border px-2.5 py-2 transition ${
                        checked
                          ? 'border-[#264E28] bg-[#264E28]/10'
                          : 'border-[#264E28]/20 bg-[#F8F5EE]/50 opacity-70'
                      }`}
                    >
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={isSpinning}
                          onChange={() => toggleParticipant(item.id)}
                          className="h-4 w-4 shrink-0 accent-[#264E28]"
                        />
                        <span className="truncate text-xs font-bold text-[#231A12]">
                          {item.avatar} {item.alias}
                        </span>
                      </label>

                      {item.isManual && (
                        <button
                          type="button"
                          disabled={isSpinning}
                          onClick={() => handleRemoveManualGuest(item.id)}
                          title="Quitar invitado manual"
                          className="rounded-lg p-1 text-red-600 hover:bg-red-50 disabled:opacity-50"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
