import React, { useMemo } from 'react';
import { Crown, Medal, Timer, Trophy } from 'lucide-react';
import { formatSeconds, sortPlayersByRanking } from '../../lib/tournamentUtils';
import { Player } from '../../types/tournament';

interface RankingViewProps {
  players: Player[];
  currentPlayer: Player;
}

export const RankingView: React.FC<RankingViewProps> = ({
  players,
  currentPlayer,
}) => {
  const ranked = useMemo(() => sortPlayersByRanking(players), [players]);
  const topThree = ranked.slice(0, 3);

  return (
    <div className="space-y-5 animate-pop-in">
      <div className="rounded-3xl border-2 border-cuero bg-white p-5 text-center shadow-card">
        <span className="criollo-stamp inline-flex items-center gap-1 rounded-full bg-bombilla-claro px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-calabaza">
          <Trophy className="h-3 w-3 text-bombilla" />
          Resultados Oficiales
        </span>
        <h2 className="mt-2 font-display text-2xl font-bold text-tinta">
          Ranking de la Trivia Matera
        </h2>
        <p className="mt-1 text-xs text-calabaza">
          Ordenado por mayor puntaje y menor tiempo en caso de empate. Con esto se arman los cruces (1° vs Último).
        </p>

        {/* Podio Top 3 */}
        {topThree.length > 0 && (
          <div className="mt-5 grid grid-cols-3 items-end gap-2">
            {/* 2do lugar */}
            <div className="order-1 rounded-2xl border border-cuero bg-pergamino/70 p-2.5">
              {topThree[1] ? (
                <>
                  <div className="text-xs font-extrabold text-calabaza">🥈 2°</div>
                  <div className="mt-1 text-2xl">{topThree[1].avatar}</div>
                  <p className="mt-0.5 truncate text-xs font-bold text-tinta">
                    {topThree[1].alias}
                  </p>
                  <p className="text-[11px] font-bold text-yerba">
                    {topThree[1].quiz_score}/11
                  </p>
                  <p className="font-mono text-[10px] text-calabaza">
                    {formatSeconds(topThree[1].quiz_time_ms)}
                  </p>
                </>
              ) : (
                <div className="py-4 text-xs text-cuero">—</div>
              )}
            </div>

            {/* 1er lugar */}
            <div className="order-2 rounded-2xl border-2 border-bombilla bg-bombilla-claro p-3 shadow-sm">
              <Crown className="mx-auto h-5 w-5 text-bombilla" />
              <div className="text-xs font-extrabold text-calabaza">🥇 1°</div>
              <div className="mt-1 text-3xl">{topThree[0].avatar}</div>
              <p className="mt-0.5 truncate text-sm font-extrabold text-tinta">
                {topThree[0].alias}
              </p>
              <p className="text-xs font-extrabold text-yerba">
                {topThree[0].quiz_score}/11
              </p>
              <p className="font-mono text-[11px] text-calabaza">
                {formatSeconds(topThree[0].quiz_time_ms)}
              </p>
            </div>

            {/* 3er lugar */}
            <div className="order-3 rounded-2xl border border-cuero bg-pergamino/70 p-2.5">
              {topThree[2] ? (
                <>
                  <div className="text-xs font-extrabold text-calabaza">🥉 3°</div>
                  <div className="mt-1 text-2xl">{topThree[2].avatar}</div>
                  <p className="mt-0.5 truncate text-xs font-bold text-tinta">
                    {topThree[2].alias}
                  </p>
                  <p className="text-[11px] font-bold text-yerba">
                    {topThree[2].quiz_score}/11
                  </p>
                  <p className="font-mono text-[10px] text-calabaza">
                    {formatSeconds(topThree[2].quiz_time_ms)}
                  </p>
                </>
              ) : (
                <div className="py-4 text-xs text-cuero">—</div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Tabla completa */}
      <div className="rounded-3xl border-2 border-cuero bg-white p-4 shadow-card">
        <div className="mb-3 flex items-center justify-between px-1">
          <h3 className="flex items-center gap-1.5 font-display text-base font-bold text-tinta">
            <Medal className="h-4 w-4 text-yerba" />
            Tabla General
          </h3>
          <span className="text-xs font-semibold text-calabaza">
            {ranked.length} jugadores
          </span>
        </div>

        <div className="space-y-2">
          {ranked.map((player, index) => {
            const isMe = player.id === currentPlayer.id;
            const finished = Boolean(player.quiz_finished_at);
            return (
              <div
                key={player.id}
                className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 ${
                  isMe
                    ? 'border-yerba bg-yerba-suave ring-1 ring-yerba/30'
                    : 'border-cuero bg-pergamino/40'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                      index === 0
                        ? 'bg-bombilla text-white'
                        : index <= 2
                          ? 'bg-calabaza text-white'
                          : 'bg-cuero/60 text-tinta'
                    }`}
                  >
                    {index + 1}
                  </span>
                  <span className="text-xl leading-none">{player.avatar}</span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-tinta">
                      {player.alias}
                      {isMe && (
                        <span className="ml-1.5 text-[10px] font-extrabold uppercase text-yerba">
                          (Vos)
                        </span>
                      )}
                    </p>
                    {!finished && (
                      <p className="text-[10px] font-semibold text-calabaza/70">
                        Sin terminar la trivia
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="rounded-full border border-yerba/20 bg-white px-2.5 py-0.5 text-xs font-extrabold text-yerba">
                    {player.quiz_score}/11
                  </span>
                  <span className="flex items-center gap-1 font-mono text-xs font-semibold text-calabaza min-w-[54px] justify-end">
                    <Timer className="h-3 w-3 opacity-60" />
                    {formatSeconds(player.quiz_time_ms)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
