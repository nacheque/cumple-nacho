import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  Mountain,
  Vote as VoteIcon,
  Volume2,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { sortPlayersByLeaguePoints } from '../../lib/tournamentUtils';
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
  players,
  matches,
  votes,
  currentPlayer,
}) => {
  const [votingFor, setVotingFor] = useState<string | null>(null);
  const [voteError, setVoteError] = useState<string | null>(null);

  const pollMatch = useMemo(
    () => matches.find((m) => m.round === round && m.is_poll) || null,
    [matches, round]
  );

  const pollVotes = useMemo(
    () => (pollMatch ? votes.filter((v) => v.match_id === pollMatch.id) : []),
    [votes, pollMatch]
  );

  const myVote = useMemo(
    () => pollVotes.find((v) => v.voter_id === currentPlayer.id),
    [pollVotes, currentPlayer.id]
  );

  const totalVotes = pollVotes.length;
  const isCompleted =
    pollMatch?.status === 'COMPLETED' || Boolean(pollMatch?.winner_id);

  // Orden estable por puntos de liga para que las tarjetas no salten mientras se vota
  const orderedPlayers = useMemo(
    () => sortPlayersByLeaguePoints(players),
    [players]
  );

  const isMontana = round === 'ROUND_MONTANA';

  const handleVote = async (candidateId: string) => {
    if (!pollMatch || votingFor || myVote || isCompleted) return;
    if (candidateId === currentPlayer.id) return;

    setVotingFor(candidateId);
    setVoteError(null);

    const { error } = await supabase.from('votes').insert({
      match_id: pollMatch.id,
      voter_id: currentPlayer.id,
      voted_for_id: candidateId,
    });

    if (error) {
      if (error.code === '23505') {
        setVoteError('Ya emitiste tu voto en esta ronda.');
      } else {
        setVoteError('No se pudo registrar el voto. Reintentá.');
      }
    }

    setVotingFor(null);
  };

  return (
    <div className="space-y-5 animate-pop-in">
      {/* Encabezado de etapa */}
      <div className="rounded-3xl border-2 border-cuero bg-white p-5 shadow-card">
        <div className="flex items-center justify-between gap-2">
          <span className="criollo-stamp inline-flex items-center gap-1.5 rounded-full bg-yerba-suave px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-yerba">
            {isMontana ? (
              <Mountain className="h-3.5 w-3.5" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
            {isMontana ? 'Competencia de Técnica' : 'Concurso de Sonoridad'}
          </span>

          <span className="rounded-full bg-bombilla-claro px-2.5 py-0.5 text-[11px] font-extrabold text-calabaza">
            {totalVotes} {totalVotes === 1 ? 'voto' : 'votos'} en vivo
          </span>
        </div>

        <h2 className="mt-2 font-display text-2xl font-bold text-tinta">
          {isMontana ? 'Montaña o Laguna' : 'El Ruido del Mate'}
        </h2>
        <p className="mt-1 text-sm text-calabaza">
          {isMontana
            ? 'Todos arman su mate y suman puntos para la Liga. Votá al cebador con la mejor montaña de yerba (1° +100, 2° +70, 3° +50, resto +25 pts).'
            : 'Todos compiten por el sorbido más limpio y folklórico. Votá al mejor ruido del mate para sumar puntos en la Liga (1° +100, 2° +70, 3° +50, resto +25 pts).'}
        </p>
      </div>

      {voteError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700">
          {voteError}
        </div>
      )}

      {!pollMatch ? (
        <div className="rounded-3xl border-2 border-cuero bg-white p-6 text-center text-sm text-calabaza">
          Esperando que Nacho y Anita abran la votación de esta ronda...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {orderedPlayers.map((player) => {
            const voteCount = pollVotes.filter(
              (v) => v.voted_for_id === player.id
            ).length;
            const pct =
              totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0;
            const isSelf = player.id === currentPlayer.id;
            const votedForThis = myVote?.voted_for_id === player.id;
            const isWinner = pollMatch.winner_id === player.id;

            return (
              <div
                key={player.id}
                className={`flex flex-col justify-between rounded-3xl border-2 bg-white p-4 shadow-card transition ${
                  isWinner
                    ? 'border-bombilla bg-bombilla-claro/50 ring-2 ring-bombilla/30'
                    : votedForThis
                      ? 'border-yerba bg-yerba-suave/50'
                      : 'border-cuero'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-3xl leading-none">
                        {player.avatar}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-base font-extrabold text-tinta">
                          {player.alias}
                        </p>
                        <p className="text-[11px] font-bold text-calabaza">
                          {player.points ?? 0} pts en Liga
                          {isSelf ? ' • Vos' : ''}
                        </p>
                      </div>
                    </div>

                    {isWinner && (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-bombilla px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-white">
                        <Crown className="h-3 w-3" /> 1° Puesto
                      </span>
                    )}
                  </div>

                  {/* Barra de votos */}
                  <div className="mt-3">
                    <div className="mb-1 flex items-center justify-between text-xs font-bold text-calabaza">
                      <span>
                        {voteCount} {voteCount === 1 ? 'voto' : 'votos'}
                      </span>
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
                </div>

                {/* Botón de voto */}
                {!isCompleted && (
                  <div className="mt-3">
                    {isSelf ? (
                      <div className="rounded-xl border border-cuero bg-pergamino/70 px-3 py-2 text-center text-xs font-bold text-calabaza">
                        Tu participación — no podés autovotarte
                      </div>
                    ) : myVote ? (
                      <div
                        className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold ${
                          votedForThis
                            ? 'bg-yerba text-white'
                            : 'border border-cuero bg-pergamino/50 text-calabaza/70'
                        }`}
                      >
                        {votedForThis ? (
                          <>
                            <CheckCircle2 className="h-4 w-4" /> Tu voto
                          </>
                        ) : (
                          'Voto registrado'
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={votingFor !== null}
                        onClick={() => handleVote(player.id)}
                        className="btn-tactile flex w-full items-center justify-center gap-1.5 rounded-xl bg-yerba px-4 py-2.5 text-xs font-extrabold text-white shadow-stamp hover:bg-yerba-hoja disabled:opacity-60"
                      >
                        <VoteIcon className="h-4 w-4" />
                        <span>
                          {votingFor === player.id
                            ? 'Enviando...'
                            : `Votar a ${player.alias}`}
                        </span>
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
