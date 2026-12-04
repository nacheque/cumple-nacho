import React, { useEffect, useMemo, useRef } from 'react';
import {
  Award,
  Crown,
  ExternalLink,
  Mountain,
  Music,
  RotateCw,
  Sparkles,
  Users,
  Volume2,
  Zap,
} from 'lucide-react';
import { YOUTUBE_PLAYLIST_URL } from '../../data/quizQuestions';
import {
  formatSeconds,
  getEffectiveSpeedTimeMs,
  getMatchParticipantIds,
  sortPlayersByLeaguePoints,
  sortPlayersByRanking,
} from '../../lib/tournamentUtils';
import { GameState, Match, Player } from '../../types/tournament';

interface PodiumViewProps {
  gameState: GameState;
  players: Player[];
  matches: Match[];
}

const CONFETTI_COLORS = ['#2D5A27', '#4A7C44', '#C8963E', '#E3B963', '#FFFFFF'];

export const PodiumView: React.FC<PodiumViewProps> = ({
  gameState,
  players,
  matches,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Confeti festivo verde / dorado
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId = 0;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const particles = Array.from({ length: 85 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * -canvas.height,
      w: 6 + Math.random() * 6,
      h: 8 + Math.random() * 8,
      vx: -1.2 + Math.random() * 2.4,
      vy: 2 + Math.random() * 3,
      rot: Math.random() * Math.PI * 2,
      vRot: -0.08 + Math.random() * 0.16,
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
      animationFrameId = window.requestAnimationFrame(render);
    };

    animationFrameId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const playerMap = useMemo(
    () => new Map(players.map((p) => [p.id, p])),
    [players]
  );

  const rankedQuiz = useMemo(() => sortPlayersByRanking(players), [players]);
  const rankedLeague = useMemo(
    () => sortPlayersByLeaguePoints(players),
    [players]
  );
  const topThreeLeague = rankedLeague.slice(0, 3);

  const finalMatch = useMemo(
    () => matches.find((m) => m.round === 'ROUND_FINAL' && !m.is_poll),
    [matches]
  );

  const champion = useMemo(() => {
    const id = gameState.champion_id || finalMatch?.winner_id;
    return id ? playerMap.get(id) : rankedLeague[0];
  }, [gameState.champion_id, finalMatch, playerMap, rankedLeague]);

  const getStageWinnersText = (round: Match['round']): string => {
    if (round === 'ROUND_MONTANA' || round === 'ROUND_SONORIDAD') {
      const poll = matches.find((m) => m.round === round && m.is_poll);
      if (!poll) return 'Etapa sin disputar';
      const winner = poll.winner_id ? playerMap.get(poll.winner_id) : undefined;
      return winner ? `${winner.avatar} ${winner.alias}` : 'Sin definir';
    }

    const roundMatches = matches.filter((m) => m.round === round && !m.is_poll);
    if (roundMatches.length === 0) return 'Etapa sin disputar';

    if (round === 'ROUND_SENSORIAL') {
      const winningDuplas = roundMatches.filter((m) => Boolean(m.winner_id));
      if (winningDuplas.length === 0) return 'Sin definir';
      return winningDuplas
        .map((m) =>
          getMatchParticipantIds(m)
            .map((id) => playerMap.get(id))
            .filter((p): p is Player => Boolean(p))
            .map((p) => `${p.avatar} ${p.alias}`)
            .join(' & ')
        )
        .join(' | ');
    }

    const winners = roundMatches
      .map((m) => (m.winner_id ? playerMap.get(m.winner_id) : undefined))
      .filter((p): p is Player => Boolean(p));

    if (winners.length === 0) return 'Sin definir';
    return winners.map((p) => `${p.avatar} ${p.alias}`).join(', ');
  };

  const fastestSpeedRecord = useMemo(() => {
    const speedMatches = matches.filter(
      (m) => m.round === 'ROUND_VELOCIDAD' && !m.is_bye && !m.is_poll
    );
    let best: { player: Player; ms: number } | null = null;
    for (const m of speedMatches) {
      const candidates: Array<{ id: string | null; ms: number | null }> = [
        {
          id: m.player1_id,
          ms: getEffectiveSpeedTimeMs(m.player1_time_ms, m.player1_penalty_ms),
        },
        {
          id: m.player2_id,
          ms: getEffectiveSpeedTimeMs(m.player2_time_ms, m.player2_penalty_ms),
        },
      ];
      for (const c of candidates) {
        if (c.id && c.ms !== null) {
          const p = playerMap.get(c.id);
          if (p && (!best || c.ms < best.ms)) {
            best = { player: p, ms: c.ms };
          }
        }
      }
    }
    return best;
  }, [matches, playerMap]);

  const stageBadges = [
    {
      title: '1° Trivia Matera',
      icon: Sparkles,
      winner: rankedQuiz[0]
        ? `${rankedQuiz[0].avatar} ${rankedQuiz[0].alias} (${rankedQuiz[0].quiz_score}/11 en ${formatSeconds(rankedQuiz[0].quiz_time_ms)})`
        : 'Sin definir',
    },
    {
      title: 'Montaña o Laguna',
      icon: Mountain,
      winner: getStageWinnersText('ROUND_MONTANA'),
    },
    {
      title: 'El Ruido del Mate',
      icon: Volume2,
      winner: getStageWinnersText('ROUND_SONORIDAD'),
    },
    {
      title: 'Batalla de Velocidad',
      icon: Zap,
      winner: fastestSpeedRecord
        ? `${getStageWinnersText('ROUND_VELOCIDAD')} (Récord: ${fastestSpeedRecord.player.alias} ${formatSeconds(fastestSpeedRecord.ms)})`
        : getStageWinnersText('ROUND_VELOCIDAD'),
    },
    {
      title: 'Desafío Sensorial',
      icon: Users,
      winner: getStageWinnersText('ROUND_SENSORIAL'),
    },
    {
      title: 'Mate Invertido 180°',
      icon: RotateCw,
      winner: champion ? `${champion.avatar} ${champion.alias}` : 'Sin definir',
    },
  ];

  return (
    <>
      <canvas
        ref={canvasRef}
        className="pointer-events-none fixed inset-0 z-40 h-full w-full"
      />

      <div className="relative z-10 space-y-5 animate-pop-in">
        {/* Tarjeta Gran Campeón */}
        <div className="overflow-hidden rounded-3xl border-2 border-bombilla bg-white text-center shadow-card">
          <div className="bg-gradient-to-br from-yerba via-yerba-hoja to-yerba-oscuro px-6 py-8 text-white">
            <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full border-2 border-bombilla bg-bombilla/20 shadow-lg">
              <Crown className="h-9 w-9 text-bombilla" />
            </div>

            <span className="inline-block rounded-full border border-bombilla/80 bg-black/20 px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-widest text-bombilla-claro">
              ¡Salud, Campeón!
            </span>

            <h2 className="mt-3 font-display text-3xl font-extrabold">
              Gran Campeón Matero
            </h2>

            {champion ? (
              <div className="mt-5 rounded-3xl border-2 border-bombilla bg-white/10 p-5 backdrop-blur-sm">
                <div className="text-5xl">{champion.avatar}</div>
                <p className="mt-2 font-display text-3xl font-extrabold text-bombilla-claro">
                  {champion.alias}
                </p>
                <p className="mt-1 text-xs font-semibold text-yerba-suave">
                  Rey indiscutido del mate en el Cumple de Nacho 🧉
                </p>
              </div>
            ) : (
              <p className="mt-3 text-sm text-yerba-suave">
                ¡Torneo finalizado!
              </p>
            )}
          </div>

          <div className="bg-bombilla-claro/60 px-5 py-3 text-xs font-bold text-calabaza">
            🧉 ¡Aplauso general para todos los cebadores del Cumple de Nacho!
          </div>
        </div>

        {/* Podio Top 3 de Puntos de la Liga */}
        {topThreeLeague.length > 0 && (
          <div className="rounded-3xl border-2 border-cuero bg-white p-5 text-center shadow-card">
            <h3 className="font-display text-lg font-bold text-tinta">
              Podio Final del Torneo
            </h3>
            <p className="mt-0.5 text-xs text-calabaza">
              Resultado definitivo con los puntos de la Gran Final incluidos
            </p>

            <div className="mt-4 grid grid-cols-3 items-end gap-2">
              <div className="order-1 rounded-2xl border border-cuero bg-pergamino/70 p-2.5">
                {topThreeLeague[1] ? (
                  <>
                    <div className="text-xs font-extrabold text-calabaza">🥈 2°</div>
                    <div className="mt-1 text-2xl">{topThreeLeague[1].avatar}</div>
                    <p className="mt-0.5 truncate text-xs font-bold text-tinta">
                      {topThreeLeague[1].alias}
                    </p>
                    <p className="text-xs font-extrabold text-yerba">
                      {topThreeLeague[1].points ?? 0} pts
                    </p>
                  </>
                ) : (
                  <div className="py-4 text-xs text-cuero">—</div>
                )}
              </div>

              <div className="order-2 rounded-2xl border-2 border-bombilla bg-bombilla-claro p-3 shadow-sm">
                <div className="text-xs font-extrabold text-calabaza">🥇 1°</div>
                <div className="mt-1 text-3xl">{topThreeLeague[0].avatar}</div>
                <p className="mt-0.5 truncate text-sm font-extrabold text-tinta">
                  {topThreeLeague[0].alias}
                </p>
                <p className="text-sm font-extrabold text-yerba">
                  {topThreeLeague[0].points ?? 0} pts
                </p>
              </div>

              <div className="order-3 rounded-2xl border border-cuero bg-pergamino/70 p-2.5">
                {topThreeLeague[2] ? (
                  <>
                    <div className="text-xs font-extrabold text-calabaza">🥉 3°</div>
                    <div className="mt-1 text-2xl">{topThreeLeague[2].avatar}</div>
                    <p className="mt-0.5 truncate text-xs font-bold text-tinta">
                      {topThreeLeague[2].alias}
                    </p>
                    <p className="text-xs font-extrabold text-yerba">
                      {topThreeLeague[2].points ?? 0} pts
                    </p>
                  </>
                ) : (
                  <div className="py-4 text-xs text-cuero">—</div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Cuadro de honor por etapa */}
        <div className="rounded-3xl border-2 border-cuero bg-white p-5 shadow-card">
          <div className="mb-4 flex items-center gap-2">
            <Award className="h-5 w-5 text-bombilla" />
            <h3 className="font-display text-lg font-bold text-tinta">
              Cuadro de Honor del Torneo
            </h3>
          </div>

          <div className="space-y-2.5">
            {stageBadges.map((stage) => {
              const Icon = stage.icon;
              return (
                <div
                  key={stage.title}
                  className="rounded-2xl border border-cuero bg-pergamino/50 p-3.5"
                >
                  <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-yerba">
                    <Icon className="h-3.5 w-3.5 text-bombilla" />
                    <span>{stage.title}</span>
                  </div>
                  <p className="mt-1.5 text-sm font-bold text-tinta">
                    {stage.winner}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Cierre musical */}
        <a
          href={YOUTUBE_PLAYLIST_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-tactile flex items-center justify-between rounded-3xl border-2 border-cuero bg-white p-4 shadow-card transition hover:border-bombilla hover:bg-bombilla-claro/40"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-yerba-suave text-yerba">
              <Music className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-base font-bold text-tinta">
                Seguí la ronda con "Raíz y Campo"
              </p>
              <p className="text-xs text-calabaza">
                Abrir playlist colaborativa del cumple en YouTube
              </p>
            </div>
          </div>
          <ExternalLink className="h-4 w-4 text-calabaza" />
        </a>
      </div>
    </>
  );
};
