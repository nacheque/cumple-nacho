import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  EyeOff,
  Megaphone,
  Sparkles,
  Timer,
  Users,
  Vote as VoteIcon,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { formatSeconds, getMatchParticipantIds } from '../../lib/tournamentUtils';
import { GameState, Match, Player, Vote } from '../../types/tournament';

interface SensorialViewProps {
  gameState: GameState;
  players: Player[];
  matches: Match[];
  votes: Vote[];
  currentPlayer: Player;
}

export const SensorialView: React.FC<SensorialViewProps> = ({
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

  const pollMatch = useMemo(
    () => matches.find((m) => m.round === 'ROUND_SENSORIAL' && m.is_poll) || null,
    [matches]
  );

  const duplas = useMemo(
    () =>
      matches
        .filter((m) => m.round === 'ROUND_SENSORIAL' && !m.is_poll)
        .sort((a, b) => a.match_order - b.match_order),
    [matches]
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

  const handleVoteDupla = async (duplaId: string) => {
    if (!pollMatch || votingFor) return;
    setVotingFor(duplaId);
    setVoteError(null);

    const { error } = await supabase.from('votes').insert({
      match_id: pollMatch.id,
      voter_id: currentPlayer.id,
      voted_for_id: duplaId,
    });

    if (error) {
      if (error.code === '23505') {
        setVoteError('Ya votaste en el Desafío Sensorial.');
      } else {
        setVoteError('No se pudo guardar el voto. Reintentá.');
      }
    }

    setVotingFor(null);
  };

  return (
    <div className="space-y-5 animate-pop-in">
      {/* Encabezado */}
      <div className="rounded-3xl border-2 border-cuero bg-white p-5 shadow-card">
        <span className="criollo-stamp inline-flex items-center gap-1.5 rounded-full bg-yerba-suave px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-yerba">
          <Users className="h-3.5 w-3.5" />
          Desafío Sensorial en Duplas
        </span>
        <h2 className="mt-2 font-display text-2xl font-bold text-tinta">
          A Ciegas y de Palabra
        </h2>
        <p className="mt-1 text-sm text-calabaza">
          Duplas armadas al azar con todos los jugadores. <strong>El Armador</strong> arma el mate con los ojos vendados y <strong>El Guía</strong> lo orienta sin tocar nada. ¡Votá qué dupla logró el mejor desempeño! (1° +100, 2° +50, resto +25 pts c/u).
        </p>

        <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
          <div className="flex items-center gap-2 rounded-2xl border border-cuero bg-pergamino/60 px-3 py-2">
            <EyeOff className="h-4 w-4 shrink-0 text-calabaza" />
            <div>
              <p className="font-extrabold text-tinta">El Armador</p>
              <p className="text-[11px] text-calabaza">Ojos vendados</p>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-2xl border border-cuero bg-pergamino/60 px-3 py-2">
            <Megaphone className="h-4 w-4 shrink-0 text-yerba" />
            <div>
              <p className="font-extrabold text-tinta">El Guía</p>
              <p className="text-[11px] text-calabaza">Solo indicaciones</p>
            </div>
          </div>
        </div>
      </div>

      {voteError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700">
          {voteError}
        </div>
      )}

      {duplas.length === 0 ? (
        <div className="rounded-3xl border-2 border-cuero bg-white p-6 text-center text-sm text-calabaza">
          Esperando que Nacho y Anita sorteen las duplas...
        </div>
      ) : (
        <div className="space-y-3.5">
          {duplas.map((dupla) => {
            const memberIds = getMatchParticipantIds(dupla);
            const members = memberIds
              .map((id) => playerMap.get(id))
              .filter((p): p is Player => Boolean(p));

            const isSpotlight = gameState.active_match_id === dupla.id;
            const isMyDupla = memberIds.includes(currentPlayer.id);
            const isWinner = Boolean(dupla.winner_id);
            const duplaVotes = pollVotes.filter(
              (v) => v.voted_for_id === dupla.id
            ).length;
            const pct =
              totalVotes > 0 ? Math.round((duplaVotes / totalVotes) * 100) : 0;
            const votedThis = myVote?.voted_for_id === dupla.id;

            return (
              <div
                key={dupla.id}
                className={`rounded-3xl border-2 bg-white p-4 shadow-card transition ${
                  isWinner
                    ? 'border-bombilla bg-bombilla-claro/40'
                    : isSpotlight
                      ? 'border-yerba ring-2 ring-yerba/20'
                      : 'border-cuero'
                }`}
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase ${
                        isWinner
                          ? 'bg-bombilla text-white'
                          : isSpotlight
                            ? 'bg-yerba text-white'
                            : 'bg-pergamino text-calabaza border border-cuero'
                      }`}
                    >
                      {isSpotlight && !isWinner && (
                        <Sparkles className="h-3 w-3 text-bombilla" />
                      )}
                      {members.length === 3 ? 'Trío' : 'Dupla'} #{dupla.match_order}
                      {isSpotlight && !isWinner ? ' • En Mesa' : ''}
                    </span>

                    {isWinner && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-yerba-suave px-2 py-0.5 text-[10px] font-extrabold text-yerba">
                        <Crown className="h-3 w-3 text-bombilla" /> 1° Dupla (+100 pts)
                      </span>
                    )}
                  </div>

                  {dupla.player1_time_ms !== null && (
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-calabaza">
                      <Timer className="h-3.5 w-3.5 text-yerba" />
                      {formatSeconds(dupla.player1_time_ms)}
                    </span>
                  )}
                </div>

                {/* Integrantes con Roles */}
                <div className="space-y-2">
                  {members.map((member, idx) => {
                    const roleLabel =
                      idx === 0
                        ? '🙈 El Armador'
                        : idx === 1
                          ? '🗣️ El Guía'
                          : '🗣️ Co-Guía';
                    return (
                      <div
                        key={member.id}
                        className={`flex items-center justify-between rounded-2xl border px-3 py-2 ${
                          member.id === currentPlayer.id
                            ? 'border-yerba bg-yerba-suave'
                            : 'border-cuero bg-pergamino/50'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xl">{member.avatar}</span>
                          <span className="truncate text-sm font-bold text-tinta">
                            {member.alias}
                            {member.id === currentPlayer.id ? ' (Vos)' : ''}
                          </span>
                        </div>
                        <span className="shrink-0 rounded-full border border-cuero bg-white px-2.5 py-0.5 text-[11px] font-bold text-calabaza">
                          {roleLabel}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Votación */}
                {pollMatch && (
                  <div className="mt-3 pt-3 border-t border-cuero/60">
                    <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-calabaza">
                      <span>
                        {duplaVotes} {duplaVotes === 1 ? 'voto' : 'votos'}
                      </span>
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

                    <div className="mt-3">
                      {isMyDupla ? (
                        <div className="rounded-xl border border-cuero bg-pergamino/70 px-3 py-2 text-center text-xs font-bold text-calabaza">
                          Es tu {members.length === 3 ? 'trío' : 'dupla'} — no podés autovotarte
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
                              <CheckCircle2 className="h-4 w-4" /> Votaste por esta dupla
                            </>
                          ) : (
                            'Ya emitiste tu voto en esta ronda'
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={votingFor !== null}
                          onClick={() => handleVoteDupla(dupla.id)}
                          className="btn-tactile flex w-full items-center justify-center gap-1.5 rounded-xl bg-yerba px-4 py-2.5 text-xs font-extrabold text-white shadow-stamp hover:bg-yerba-hoja disabled:opacity-60"
                        >
                          <VoteIcon className="h-4 w-4" />
                          <span>
                            {votingFor === dupla.id
                              ? 'Registrando voto...'
                              : `Votar Dupla #${dupla.match_order}`}
                          </span>
                        </button>
                      )}
                    </div>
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
