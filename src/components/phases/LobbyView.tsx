import React from 'react';
import { Clock, Flame, Users } from 'lucide-react';
import { Player } from '../../types/tournament';

interface LobbyViewProps {
  players: Player[];
  currentPlayer: Player;
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  players,
  currentPlayer,
}) => {
  return (
    <div className="space-y-5 animate-pop-in">
      {/* Bienvenida */}
      <div className="relative overflow-hidden rounded-3xl border-2 border-cuero bg-white p-5 shadow-card">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="criollo-stamp inline-flex items-center gap-1 rounded-full bg-bombilla-claro px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-calabaza">
              <Flame className="h-3 w-3 text-bombilla" />
              Calentando la pava
            </span>
            <h2 className="mt-2 font-display text-2xl font-bold text-tinta">
              Sala de Espera Matera
            </h2>
            <p className="mt-1 text-sm text-calabaza">
              Ya estás anotado como{' '}
              <strong className="text-tinta">
                {currentPlayer.avatar} {currentPlayer.alias}
              </strong>
              . Esperá a que Nacho y Anita larguen la Trivia inicial.
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-2xl border border-yerba/20 bg-yerba-suave px-3.5 py-2.5 text-xs font-semibold text-yerba">
          <Clock className="h-4 w-4 shrink-0 animate-pulse" />
          <span>
            Tu pantalla cambiará sola en cuanto arranque el Torneo. ¡No cierres la app!
          </span>
        </div>
      </div>

      {/* Lista de Cebadores */}
      <div className="rounded-3xl border-2 border-cuero bg-white p-5 shadow-card">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-yerba" />
            <h3 className="font-display text-lg font-bold text-tinta">
              Cebadores inscriptos
            </h3>
          </div>
          <span className="rounded-full bg-yerba px-2.5 py-0.5 text-xs font-bold text-white">
            {players.length}
          </span>
        </div>

        {players.length === 0 ? (
          <p className="py-6 text-center text-sm text-calabaza">
            Todavía no hay cebadores en la ronda...
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {players.map((player) => {
              const isMe = player.id === currentPlayer.id;
              return (
                <div
                  key={player.id}
                  className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 transition ${
                    isMe
                      ? 'border-yerba bg-yerba-suave ring-1 ring-yerba/30'
                      : 'border-cuero bg-pergamino/50'
                  }`}
                >
                  <span className="text-xl leading-none">{player.avatar}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-tinta">
                      {player.alias}
                    </p>
                    {isMe && (
                      <p className="text-[10px] font-extrabold uppercase tracking-wide text-yerba">
                        Sos vos
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
