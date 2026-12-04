import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  Mountain,
  ShieldAlert,
  Sparkles,
  Vote as VoteIcon,
  Volume2,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { GameState, Match, Player, Vote } from '../../types/tournament';

interface VotingRoundViewProps {
  round: 'ROUND_MONTANA' | 'ROUND_SONORIDAD';
  gameState: GameState;
  players: Player[];
  matches: Match[];
  votes: Vote[];
  currentPlayer: Player;
}

export const VotingRoundView: React.FC<VotingRoundViewProps> = ({
  round,
  gameState,
  players,
  matches,
  votes,
  currentPlayer,
}) => {
  const [votingFor, setVotingFor] = useState<string | null>(null);
  const [voteError, setVoteError] = useState<string | null>(null);

  const playerMap = useMemo(
    () => new Map(players.map((p) => [p.id, p])),
    [players]
  );

  const roundMatches = useMemo(
    () =>
      matches
        .filter((m) => m.round === round && !m.is_poll)
        .sort((a, b) => a.match_order - b.match_order),
    [matches, round]
  );

  const activeMatch = useMemo(() => {
    if (gameState.active_match_id) {
      const found = roundMatches.find((m) => m.id === gameState.active_match_id);
      if (found) return found;
    }
    return (
      roundMatches.find((m) => m.status === 'ACTIVE') ||
      roundMatches.find((m) => !m.is_bye && m.status !== 'COMPLETED') ||
      roundMatches[0] ||
      null
    );
  }, [gameState.active_match_id, roundMatches]);

  const myMatch = useMemo(
    () =>
      roundMatches.find(
        (m) =>
          m.player1_id === currentPlayer.id || m.player2_id === currentPlayer.id
      ),
    [roundMatches, currentPlayer.id]
  );

  const isMontana = round === 'ROUND_MONTANA';

  const handleVote = async (matchId: string, candidateId: string) => {
    if (votingFor) return;
    setVotingFor(candidateId);
    setVoteError(null);

    const { error } = await supabase.from('votes').insert({
      match_id: matchId,
      voter_id: currentPlayer.id,
      voted_for_id: candidateId,
    });

    if (error) {
      if (error.code === '23505') {
        setVoteError('Ya emitiste tu voto en este duelo.');
      } else {
        setVoteError('No se pudo registrar el voto. Reintentá.');
      }
    }

    setVotingFor(null);
  };

  const renderMatchCard = (match: Match, isSpotlight: boolean) => {
    const p1 = match.player1_id ? playerMap.get(match.player1_id) : undefined;
    const p2 = match.player2_id ? playerMap.get(match.player2_id) : undefined;
    const matchVotes = votes.filter((v) => v.match_id === match.id);
    const p1Votes = matchVotes.filter((v) => v.voted_for_id === match.player1_id).length;
    const p2Votes = matchVotes.filter((v) => v.voted_for_id === match.player2_id).length;
    const totalVotes = p1Votes + p2Votes;

    const myVote = matchVotes.find((v) => v.voter_id === currentPlayer.id);
    const isCompetitor =
      match.player1_id === currentPlayer.id ||
      match.player2_id === currentPlayer.id;
    const isCompleted = match.status === 'COMPLETED' || Boolean(match.winner_id);

    if (match.is_bye && p1) {
      return (
        <div
          key={match.id}
          className="rounded-2xl border border-bombilla/60 bg-bombilla-claro/60 p-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xl">{p1.avatar}</span>
              <div>
                <p className="text-sm font-bold text-tinta">{p1.alias}</p>
                <p className="text-xs font-semibold text-calabaza">
                  Pase libre (Bye) — Avanza directo de ronda
                </p>
              </div>
            </div>
            <span className="rounded-full bg-bombilla px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-white">
              Clasificado
            </span>
          </div>
        </div>
      );
    }

    return (
      <div
        key={match.id}
        className={`rounded-3xl border-2 bg-white p-4 shadow-card transition ${
          isSpotlight
            ? 'border-yerba ring-2 ring-yerba/20'
            : 'border-cuero'
        }`}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider ${
              isCompleted
                ? 'bg-yerba-suave text-yerba'
                : isSpotlight
                  ? 'bg-yerba text-white'
                  : 'bg-pergamino text-calabaza border border-cuero'
            }`}
          >
            {isSpotlight && !isCompleted && (
              <span className="h-1.5 w-1.5 rounded-full bg-bombilla animate-ping" />
            )}
            Duelo #{match.match_order}
            {isSpotlight && !isCompleted ? ' • En Mesa' : ''}
          </span>

          <span className="text-xs font-bold text-calabaza">
            {totalVotes} {totalVotes === 1 ? 'voto' : 'votos'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {[p1, p2].map((player, idx) => {
            if (!player) return null;
            const voteCount = idx === 0 ? p1Votes : p2Votes;
            const pct = totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0;
            const isWinner = match.winner_id === player.id;
            const votedForThis = myVote?.voted_for_id === player.id;
            const canVote =
              !isCompetitor && !myVote && !isCompleted && isSpotlight;

            return (
              <div
                key={player.id}
                className={`relative flex flex-col justify-between rounded-2xl border-2 p-3 text-center transition ${
                  isWinner
                    ? 'border-bombilla bg-bombilla-claro/80'
                    : votedForThis
                      ? 'border-yerba bg-yerba-suave/70'
                      : 'border-cuero bg-pergamino/40'
                }`}
              >
                {isWinner && (
                  <div className="mx-auto mb-1 inline-flex items-center gap-1 rounded-full bg-bombilla px-2 py-0.5 text-[10px] font-extrabold uppercase text-white">
                    <Crown className="h-3 w-3" /> Ganador
                  </div>
                )}

                <div>
                  <div className="text-3xl">{player.avatar}</div>
                  <p className="mt-1 truncate text-sm font-extrabold text-tinta">
                    {player.alias}
                  </p>
                  {player.id === currentPlayer.id && (
                    <span className="text-[10px] font-extrabold uppercase text-yerba">
                      (Vos)
                    </span>
                  )}
                </div>

                {/* Barra de votos */}
                <div className="mt-3">
                  <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-calabaza">
                    <span>{voteCount} votos</span>
                    <span>{pct}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-cuero/40">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isWinner ? 'bg-bombilla' : 'bg-yerba'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Botón de voto */}
                {isSpotlight && !isCompleted && (
                  <div className="mt-3">
                    {isCompetitor ? (
                      <div className="rounded-xl bg-white/80 px-2 py-1.5 text-[10px] font-bold text-calabaza border border-cuero">
                        Competís acá
                      </div>
                    ) : myVote ? (
                      <div
                        className={`flex items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-bold ${
                          votedForThis
                            ? 'bg-yerba text-white'
                            : 'bg-white/70 text-calabaza/70 border border-cuero'
                        }`}
                      >
                        {votedForThis ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" /> Tu voto
                          </>
                        ) : (
                          'Votado'
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!canVote || votingFor !== null}
                        onClick={() => handleVote(match.id, player.id)}
                        className="btn-tactile flex w-full items-center justify-center gap-1 rounded-xl bg-yerba px-3 py-2 text-xs font-extrabold text-white shadow-stamp hover:bg-yerba-hoja disabled:opacity-60"
                      >
                        <VoteIcon className="h-3.5 w-3.5" />
                        <span>
                          {votingFor === player.id ? 'Enviando...' : 'Votar'}
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {isSpotlight && isCompetitor && !isCompleted && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-bombilla/50 bg-bombilla-claro px-3 py-2 text-xs font-semibold text-calabaza">
            <ShieldAlert className="h-4 w-4 shrink-0 text-bombilla" />
            <span>
              ¡Es tu turno en la mesa! Los demás invitados están votando por este duelo.
            </span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5 animate-pop-in">
      {/* Encabezado de etapa */}
      <div className="rounded-3xl border-2 border-cuero bg-white p-5 shadow-card">
        <span className="criollo-stamp inline-flex items-center gap-1.5 rounded-full bg-yerba-suave px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-yerba">
          {isMontana ? (
            <Mountain className="h-3.5 w-3.5" />
          ) : (
            <Volume2 className="h-3.5 w-3.5" />
          )}
          {isMontana ? 'Competencia de Técnica' : 'Concurso de Sonoridad'}
        </span>

        <h2 className="mt-2 font-display text-2xl font-bold text-tinta">
          {isMontana ? 'Montaña o Laguna' : 'El Ruido del Mate'}
        </h2>
        <p className="mt-1 text-sm text-calabaza">
          {isMontana
            ? 'Cada dupla arma su mate en la mesa. Todo el público (menos los 2 competidores) vota quién armó la mejor montaña de yerba.'
            : '¿Quién hace el ruidazo más limpio y folklórico al vaciar el mate? Escuchá y votá en vivo desde tu celu.'}
        </p>

        {myMatch && (
          <div className="mt-3 flex items-center gap-2 rounded-2xl border border-yerba/25 bg-yerba-suave px-3.5 py-2 text-xs font-bold text-yerba">
            <Sparkles className="h-4 w-4 shrink-0 text-bombilla" />
            <span>
              {myMatch.is_bye
                ? 'Tenés Pase Libre (Bye) en esta ronda. ¡Ya estás en la siguiente etapa!'
                : `Tu cruce asignado es el Duelo #${myMatch.match_order}.`}
            </span>
          </div>
        )}
      </div>

      {voteError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700">
          {voteError}
        </div>
      )}

      {/* Duelo destacado */}
      {activeMatch ? (
        <div className="space-y-2">
          <h3 className="px-1 text-xs font-extrabold uppercase tracking-wider text-calabaza">
            Duelo Actual en Votación
          </h3>
          {renderMatchCard(activeMatch, true)}
        </div>
      ) : (
        <div className="rounded-3xl border-2 border-cuero bg-white p-6 text-center text-sm text-calabaza">
          Esperando que Nacho y Anita generen los cruces de esta ronda...
        </div>
      )}

      {/* Resto de los cruces */}
      {roundMatches.filter((m) => m.id !== activeMatch?.id).length > 0 && (
        <div className="space-y-2.5">
          <h3 className="px-1 text-xs font-extrabold uppercase tracking-wider text-calabaza">
            Otros Cruces de la Ronda
          </h3>
          {roundMatches
            .filter((m) => m.id !== activeMatch?.id)
            .map((m) => renderMatchCard(m, false))}
        </div>
      )}
    </div>
  );
};
