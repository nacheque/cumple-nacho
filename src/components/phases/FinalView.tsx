import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  Flame,
  RotateCw,
  Timer,
  Vote as VoteIcon,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { getMatchParticipantIds } from '../../lib/tournamentUtils';
import { GameState, Match, Player, Vote } from '../../types/tournament';

interface FinalViewProps {
  gameState: GameState;
  players: Player[];
  matches: Match[];
  votes: Vote[];
  currentPlayer: Player;
  isAdminUnlocked: boolean;
}

export const FinalView: React.FC<FinalViewProps> = ({
  gameState,
  players,
  matches,
  votes,
  currentPlayer,
  isAdminUnlocked,
}) => {
  const [votingFor, setVotingFor] = useState<string | null>(null);
  const [voteError, setVoteError] = useState<string | null>(null);
  const [holdRemainingMs, setHoldRemainingMs] = useState<number | null>(null);
  const [holdDone, setHoldDone] = useState<boolean>(false);

  const playerMap = useMemo(
    () => new Map(players.map((p) => [p.id, p])),
    [players]
  );

  const finalMatch = useMemo(
    () => matches.find((m) => m.round === 'ROUND_FINAL' && !m.is_poll) || null,
    [matches]
  );

  const finalists = useMemo(() => {
    if (!finalMatch) return [];
    const ids = getMatchParticipantIds(finalMatch);
    return ids
      .map((id) => playerMap.get(id))
      .filter((p): p is Player => Boolean(p));
  }, [finalMatch, playerMap]);

  const isFinalist = useMemo(() => {
    if (!finalMatch) return false;
    return (
      currentPlayer.id === finalMatch.player1_id ||
      currentPlayer.id === finalMatch.player2_id ||
      getMatchParticipantIds(finalMatch).includes(currentPlayer.id)
    );
  }, [finalMatch, currentPlayer.id]);

  const matchVotes = useMemo(
    () => (finalMatch ? votes.filter((v) => v.match_id === finalMatch.id) : []),
    [votes, finalMatch]
  );

  const myVote = useMemo(
    () => matchVotes.find((v) => v.voter_id === currentPlayer.id),
    [matchVotes, currentPlayer.id]
  );

  const totalVotes = matchVotes.length;

  // Sincronizar reloj visual de 3 segundos para el "Mate Invertido"
  useEffect(() => {
    if (!gameState.final_hold_started_at) {
      setHoldRemainingMs(null);
      setHoldDone(false);
      return;
    }

    const startedMs = new Date(gameState.final_hold_started_at).getTime();
    const ageMs = Date.now() - startedMs;

    // Si es viejo de hace más de 15s, no animar de nuevo
    if (ageMs > 15000) {
      setHoldRemainingMs(null);
      setHoldDone(false);
      return;
    }

    setHoldDone(false);
    const interval = window.setInterval(() => {
      const elapsed = Date.now() - startedMs;
      const remaining = Math.max(0, 3000 - elapsed);
      setHoldRemainingMs(remaining);
      if (remaining === 0) {
        setHoldDone(true);
        window.clearInterval(interval);
      }
    }, 50);

    return () => window.clearInterval(interval);
  }, [gameState.final_hold_started_at]);

  const handleStartHold = async () => {
    await supabase
      .from('game_state')
      .update({
        final_hold_started_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1);
  };

  const handleVoteFinalist = async (candidateId: string) => {
    if (!finalMatch || votingFor || isFinalist) return;
    setVotingFor(candidateId);
    setVoteError(null);

    const { error } = await supabase.from('votes').insert({
      match_id: finalMatch.id,
      voter_id: currentPlayer.id,
      voted_for_id: candidateId,
    });

    if (error) {
      if (error.code === '23505') {
        setVoteError('Ya votaste en la Gran Final.');
      } else {
        setVoteError('Error al registrar tu voto. Reintentá.');
      }
    }

    setVotingFor(null);
  };

  return (
    <div className="space-y-5 animate-pop-in">
      {/* Reglas del Desafío Final */}
      <div className="overflow-hidden rounded-3xl border-2 border-bombilla bg-white shadow-card">
        <div className="bg-gradient-to-r from-yerba to-yerba-oscuro p-5 text-white">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-bombilla/70 bg-black/20 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-bombilla-claro">
            <Crown className="h-3.5 w-3.5 text-bombilla" />
            El Gran Desafío Final
          </span>
          <h2 className="mt-2 font-display text-2xl font-bold">
            Mate Invertido 180°
          </h2>
          <p className="mt-1 text-sm text-yerba-suave">
            La prueba máxima de estructura y montaña: dar vuelta el mate{' '}
            <strong>180° durante 3 segundos</strong> sin que caiga un solo granito de yerba.
          </p>
        </div>

        {/* Cronómetro visual de 3 segundos */}
        <div className="p-4 bg-bombilla-claro/40 border-t border-cuero">
          {holdRemainingMs !== null || holdDone ? (
            <div className="rounded-2xl border-2 border-bombilla bg-white p-4 text-center">
              {holdDone ? (
                <div className="animate-pop-in">
                  <p className="font-display text-2xl font-extrabold text-yerba">
                    🧉 ¡3 SEGUNDOS CUMPLIDOS!
                  </p>
                  <p className="text-xs font-semibold text-calabaza mt-1">
                    ¿Cayó yerba o quedó intacto? ¡Hora de votar!
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-calabaza">
                    ¡Mate boca abajo! Aguantando...
                  </p>
                  <p className="mt-1 font-mono text-4xl font-extrabold text-yerba">
                    {((holdRemainingMs ?? 0) / 1000).toFixed(1)}s
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 text-xs text-calabaza">
              <span className="flex items-center gap-2 font-semibold">
                <RotateCw className="h-4 w-4 text-yerba" />
                Regla: 180° boca abajo × 3 segundos sin derramar yerba.
              </span>
            </div>
          )}

          {isAdminUnlocked && (
            <button
              type="button"
              onClick={handleStartHold}
              className="btn-tactile mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-calabaza px-4 py-2.5 text-xs font-extrabold text-white shadow-stamp-leather hover:opacity-95"
            >
              <Timer className="h-4 w-4" />
              <span>Disparar Reloj de 3s (Mate Invertido)</span>
            </button>
          )}
        </div>
      </div>

      {voteError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700">
          {voteError}
        </div>
      )}

      {/* Tarjetas de Finalistas y Votación en Vivo */}
      {!finalMatch || finalists.length === 0 ? (
        <div className="rounded-3xl border-2 border-cuero bg-white p-6 text-center text-sm text-calabaza">
          Esperando la definición de los finalistas...
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-calabaza">
              <Flame className="h-3.5 w-3.5 text-bombilla" />
              Votación Final en Vivo
            </h3>
            <span className="text-xs font-bold text-yerba">
              {totalVotes} {totalVotes === 1 ? 'voto' : 'votos'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {finalists.map((finalist) => {
              const voteCount = matchVotes.filter(
                (v) => v.voted_for_id === finalist.id
              ).length;
              const pct =
                totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0;
              const isSelf = finalist.id === currentPlayer.id;
              const votedThis = myVote?.voted_for_id === finalist.id;
              const isWinner = finalMatch.winner_id === finalist.id;

              return (
                <div
                  key={finalist.id}
                  className={`rounded-3xl border-2 bg-white p-5 text-center shadow-card transition ${
                    isWinner
                      ? 'border-bombilla bg-bombilla-claro/60 ring-2 ring-bombilla/30'
                      : votedThis
                        ? 'border-yerba bg-yerba-suave/50'
                        : 'border-cuero'
                  }`}
                >
                  {isWinner && (
                    <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-bombilla px-3 py-0.5 text-[11px] font-extrabold uppercase text-white">
                      <Crown className="h-3.5 w-3.5" /> Gran Campeón
                    </span>
                  )}

                  <div className="text-4xl">{finalist.avatar}</div>
                  <h4 className="mt-2 font-display text-xl font-bold text-tinta">
                    {finalist.alias}
                  </h4>
                  {isSelf && (
                    <p className="text-[11px] font-extrabold uppercase text-yerba">
                      ¡Sos finalista!
                    </p>
                  )}

                  <div className="mt-4">
                    <div className="mb-1 flex items-center justify-between text-xs font-bold text-calabaza">
                      <span>{voteCount} votos</span>
                      <span>{pct}%</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-cuero/40">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isWinner ? 'bg-bombilla' : 'bg-yerba'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-4">
                    {isFinalist ? (
                      <div className="rounded-xl border border-cuero bg-pergamino/70 px-3 py-2 text-xs font-bold text-calabaza">
                        Estás disputando la Gran Final — vota el público
                      </div>
                    ) : myVote ? (
                      <div
                        className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold ${
                          votedThis
                            ? 'bg-yerba text-white'
                            : 'border border-cuero bg-pergamino/50 text-calabaza/70'
                        }`}
                      >
                        {votedThis ? (
                          <>
                            <CheckCircle2 className="h-4 w-4" /> Votaste por{' '}
                            {finalist.alias}
                          </>
                        ) : (
                          'Voto registrado'
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={votingFor !== null}
                        onClick={() => handleVoteFinalist(finalist.id)}
                        className="btn-tactile flex w-full items-center justify-center gap-1.5 rounded-2xl bg-yerba px-4 py-3 text-sm font-extrabold text-white shadow-stamp hover:bg-yerba-hoja disabled:opacity-60"
                      >
                        <VoteIcon className="h-4 w-4" />
                        <span>
                          {votingFor === finalist.id
                            ? 'Votando...'
                            : `Votar a ${finalist.alias}`}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
