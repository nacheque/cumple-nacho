import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Crown,
  Play,
  RotateCcw,
  Square,
  Timer,
  Zap,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import {
  formatSeconds,
  getEffectiveSpeedTimeMs,
} from '../../lib/tournamentUtils';
import { GameState, Match, Player } from '../../types/tournament';

interface VelocidadViewProps {
  gameState: GameState;
  players: Player[];
  matches: Match[];
  currentPlayer: Player;
  isAdminUnlocked: boolean;
}

export const VelocidadView: React.FC<VelocidadViewProps> = ({
  gameState,
  players,
  matches,
  currentPlayer,
  isAdminUnlocked,
}) => {
  const [countdownNum, setCountdownNum] = useState<number | null>(null);
  const [liveMs, setLiveMs] = useState<number>(0);
  const clockOffsetRef = useRef<{ startedAt: string; offsetMs: number } | null>(
    null
  );

  const playerMap = useMemo(
    () => new Map(players.map((p) => [p.id, p])),
    [players]
  );

  const speedEntries = useMemo(
    () =>
      matches
        .filter(
          (m) => m.round === 'ROUND_VELOCIDAD' && !m.is_poll && m.player1_id
        )
        .sort((a, b) => a.match_order - b.match_order),
    [matches]
  );

  const activeEntry = useMemo(() => {
    if (gameState.timer_player_id) {
      const byRunner = speedEntries.find(
        (m) => m.player1_id === gameState.timer_player_id
      );
      if (byRunner) return byRunner;
    }
    if (gameState.active_match_id) {
      const byId = speedEntries.find((m) => m.id === gameState.active_match_id);
      if (byId) return byId;
    }
    return speedEntries[0] || null;
  }, [gameState.timer_player_id, gameState.active_match_id, speedEntries]);

  // Sincronizar cuenta regresiva (diffMs < 0) y cronómetro en vivo (diffMs >= 0) desde timer_started_at
  useEffect(() => {
    if (gameState.timer_status === 'IDLE') {
      setCountdownNum(null);
      setLiveMs(0);
      clockOffsetRef.current = null;
      return;
    }

    if (gameState.timer_status === 'STOPPED') {
      setCountdownNum(null);
      setLiveMs(gameState.timer_final_ms ?? 0);
      clockOffsetRef.current = null;
      return;
    }

    if (gameState.timer_status === 'RUNNING' && gameState.timer_started_at) {
      const startMs = new Date(gameState.timer_started_at).getTime();

      if (
        !clockOffsetRef.current ||
        clockOffsetRef.current.startedAt !== gameState.timer_started_at
      ) {
        const remainingAtArrivalMs = startMs - Date.now();
        const offsetMs =
          remainingAtArrivalMs > -4000 &&
          remainingAtArrivalMs < 8000 &&
          Math.abs(remainingAtArrivalMs - 3000) > 250
            ? remainingAtArrivalMs - 3000
            : 0;
        clockOffsetRef.current = {
          startedAt: gameState.timer_started_at,
          offsetMs,
        };
      }

      const offsetMs = clockOffsetRef.current.offsetMs;

      const tick = () => {
        const diffMs = Date.now() - startMs + offsetMs;
        if (diffMs < 0) {
          setCountdownNum(Math.ceil(Math.abs(diffMs) / 1000));
          setLiveMs(0);
        } else {
          setCountdownNum(null);
          setLiveMs(diffMs);
        }
      };

      tick();
      const interval = window.setInterval(tick, 30);

      return () => window.clearInterval(interval);
    }
  }, [
    gameState.timer_status,
    gameState.timer_started_at,
    gameState.timer_final_ms,
    gameState.timer_player_id,
  ]);

  const activeRunner = gameState.timer_player_id
    ? playerMap.get(gameState.timer_player_id)
    : undefined;

  // Controles Admin rápidos para el cronómetro
  const handleStartCountdown = async (matchId: string, playerId: string) => {
    await supabase
      .from('game_state')
      .update({
        active_match_id: matchId,
        timer_player_id: playerId,
        timer_status: 'RUNNING',
        timer_started_at: new Date(Date.now() + 3000).toISOString(),
        timer_final_ms: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1);
  };

  const handleStopTimer = async () => {
    if (
      gameState.timer_status !== 'RUNNING' ||
      !gameState.timer_started_at ||
      !activeEntry ||
      !gameState.timer_player_id
    ) {
      return;
    }
    const diffMs = Date.now() - new Date(gameState.timer_started_at).getTime();
    if (diffMs < 0) return;

    const elapsedMs = Math.max(100, Math.round(diffMs));

    await Promise.all([
      supabase
        .from('matches')
        .update({ player1_time_ms: elapsedMs, status: 'COMPLETED' })
        .eq('id', activeEntry.id),
      supabase
        .from('game_state')
        .update({
          timer_status: 'STOPPED',
          timer_final_ms: elapsedMs,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1),
    ]);
  };

  const handleResetTimer = async () => {
    await supabase
      .from('game_state')
      .update({
        timer_status: 'IDLE',
        timer_started_at: null,
        timer_player_id: null,
        timer_final_ms: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1);
  };

  const handleTogglePenalty = async (match: Match) => {
    const nextPenalty = match.player1_penalty_ms > 0 ? 0 : 5000;
    await supabase
      .from('matches')
      .update({ player1_penalty_ms: nextPenalty })
      .eq('id', match.id);
  };

  return (
    <div className="space-y-5 animate-pop-in">
      {/* Cabecera */}
      <div className="rounded-3xl border-2 border-cuero bg-white p-5 shadow-card">
        <span className="criollo-stamp inline-flex items-center gap-1.5 rounded-full bg-bombilla-claro px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-calabaza">
          <Zap className="h-3.5 w-3.5 text-bombilla" />
          Batalla de Velocidad
        </span>
        <h2 className="mt-2 font-display text-2xl font-bold text-tinta">
          Tomando el Mate al Palo
        </h2>
        <p className="mt-1 text-sm text-calabaza">
          Todos pasan por el cronómetro oficial hasta que suena la bombilla. Si queda agua en el fondo: <strong>+5s de penalización</strong>. Suman puntos los mejores tiempos (1° +100, 2° +70, 3° +50, resto +25 pts).
        </p>
      </div>

      {/* Gran Cronómetro Sincronizado */}
      <div className="overflow-hidden rounded-3xl border-2 border-yerba bg-yerba-oscuro p-6 text-center text-white shadow-card">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-bombilla-claro">
          <Timer className="h-3.5 w-3.5 text-bombilla" />
          {activeRunner
            ? `Turno de: ${activeRunner.avatar} ${activeRunner.alias}`
            : 'Cronómetro Oficial'}
        </div>

        <div className="my-5 flex min-h-[100px] items-center justify-center">
          {countdownNum !== null ? (
            <div
              key={countdownNum}
              className="animate-pop-in font-display text-6xl font-extrabold tracking-tight text-bombilla sm:text-7xl"
            >
              {countdownNum}
            </div>
          ) : (
            <div className="font-mono text-5xl font-extrabold tracking-tight text-white sm:text-6xl">
              {(liveMs / 1000).toFixed(2)}
              <span className="ml-1 text-2xl text-bombilla">s</span>
            </div>
          )}
        </div>

        <div className="text-xs font-semibold text-yerba-suave/80">
          {gameState.timer_status === 'IDLE' &&
            'Esperando a que Nacho o Anita inicien la cuenta regresiva.'}
          {gameState.timer_status === 'RUNNING' &&
            countdownNum !== null &&
            '¡Preparados! Arranca al llegar a 0...'}
          {gameState.timer_status === 'RUNNING' &&
            countdownNum === null &&
            '⏱️ ¡Tomando! Se frena al escuchar el ruido final de la bombilla.'}
          {gameState.timer_status === 'STOPPED' &&
            `🏁 Tiempo oficial registrado: ${formatSeconds(gameState.timer_final_ms)}`}
        </div>

        {/* Botón gigante de frenado / reinicio cuando Admin está desbloqueado */}
        {isAdminUnlocked && gameState.timer_status === 'RUNNING' && (
          <button
            type="button"
            disabled={countdownNum !== null}
            onClick={handleStopTimer}
            className="btn-tactile mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-red-600 px-5 py-4 text-base font-extrabold text-white shadow-stamp hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Square className="h-5 w-5 fill-current" />
            <span>
              {countdownNum !== null
                ? 'Preparados...'
                : '¡RUIDO DE MATE! (Frenar)'}
            </span>
          </button>
        )}

        {isAdminUnlocked && gameState.timer_status !== 'IDLE' && (
          <button
            type="button"
            onClick={handleResetTimer}
            className="mt-2.5 inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-bold text-yerba-suave hover:bg-white/20"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reiniciar Reloj</span>
          </button>
        )}
      </div>

      {/* Cola de Todos los Jugadores */}
      {speedEntries.length === 0 ? (
        <div className="rounded-3xl border-2 border-cuero bg-white p-6 text-center text-sm text-calabaza">
          Esperando la lista de turnos de velocidad...
        </div>
      ) : (
        <div className="space-y-3">
          {speedEntries.map((entry) => {
            const player = entry.player1_id
              ? playerMap.get(entry.player1_id)
              : undefined;
            if (!player) return null;

            const effectiveMs = getEffectiveSpeedTimeMs(
              entry.player1_time_ms,
              entry.player1_penalty_ms
            );
            const isRunningNow =
              gameState.timer_player_id === player.id &&
              gameState.timer_status === 'RUNNING';
            const isRoundWinner = entry.winner_id === player.id;
            const isMe = player.id === currentPlayer.id;

            return (
              <div
                key={entry.id}
                className={`rounded-3xl border-2 bg-white p-4 shadow-card transition ${
                  isRunningNow
                    ? 'border-yerba bg-yerba-suave/50 ring-2 ring-yerba/25'
                    : isRoundWinner
                      ? 'border-bombilla bg-bombilla-claro/50'
                      : 'border-cuero'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-cuero bg-pergamino text-xs font-extrabold text-calabaza">
                      {entry.match_order}
                    </span>
                    <span className="text-2xl leading-none">{player.avatar}</span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-tinta">
                        {player.alias}
                        {isMe && (
                          <span className="ml-1.5 text-[10px] font-extrabold uppercase text-yerba">
                            (Vos)
                          </span>
                        )}
                      </p>
                      <div className="flex items-center gap-1.5">
                        {isRoundWinner && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-calabaza">
                            <Crown className="h-3 w-3 text-bombilla" /> 1° Velocidad
                          </span>
                        )}
                        {entry.player1_penalty_ms > 0 && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                            <AlertTriangle className="h-2.5 w-2.5" /> +5s agua
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 rounded-2xl border border-cuero/80 bg-pergamino/60 px-3 py-1.5 text-right">
                    <p className="text-[10px] font-bold uppercase text-calabaza">
                      Tiempo
                    </p>
                    <p className="font-mono text-lg font-extrabold text-tinta">
                      {formatSeconds(effectiveMs)}
                    </p>
                  </div>
                </div>

                {isAdminUnlocked && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleStartCountdown(entry.id, player.id)}
                      disabled={gameState.timer_status === 'RUNNING'}
                      className="btn-tactile flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-yerba px-3 py-2 text-xs font-bold text-white hover:bg-yerba-hoja disabled:opacity-50"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Cuenta Regresiva</span>
                    </button>

                    {entry.player1_time_ms !== null && (
                      <button
                        type="button"
                        onClick={() => handleTogglePenalty(entry)}
                        className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                          entry.player1_penalty_ms > 0
                            ? 'border-red-300 bg-red-50 text-red-700'
                            : 'border-cuero bg-white text-calabaza hover:border-bombilla'
                        }`}
                      >
                        {entry.player1_penalty_ms > 0
                          ? 'Quitar +5s Penaliz.'
                          : '+5s Penalización'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
