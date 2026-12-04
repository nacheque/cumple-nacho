import React from 'react';
import { Lock, Music, ShieldCheck, Trophy, Wifi } from 'lucide-react';
import { YOUTUBE_PLAYLIST_URL } from '../data/quizQuestions';
import { ConnectionState } from '../hooks/useTournamentRealtime';
import { Player } from '../types/tournament';

interface HeaderProps {
  currentPlayer: Player | null;
  isAdminUnlocked: boolean;
  onOpenAdmin: () => void;
  onOpenStandings: () => void;
  connectionState: ConnectionState;
}

export const Header: React.FC<HeaderProps> = ({
  currentPlayer,
  isAdminUnlocked,
  onOpenAdmin,
  onOpenStandings,
  connectionState,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-cuero bg-pergamino/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-4 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          {/* Escudo criollo */}
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-bombilla bg-yerba text-lg shadow-sm">
            <span role="img" aria-label="Mate">
              🧉
            </span>
            <span
              title={
                connectionState === 'live'
                  ? 'Conectado en tiempo real'
                  : 'Sincronizando...'
              }
              className={`absolute -bottom-1 -right-1 h-3 w-3 rounded-full border-2 border-pergamino ${
                connectionState === 'live'
                  ? 'bg-emerald-500 animate-pulse'
                  : connectionState === 'unconfigured'
                    ? 'bg-red-500'
                    : 'bg-amber-400 animate-ping'
              }`}
            />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="truncate font-display text-base font-bold leading-tight text-tinta sm:text-lg">
                Torneo Matero
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full border border-cuero bg-white px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-calabaza">
                <Wifi className="h-2.5 w-2.5 text-yerba" />
                Vivo
              </span>
            </div>
            <p className="truncate text-xs font-medium text-calabaza">
              Cumple de Nacho 🇦🇷
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {currentPlayer && (
            <div
              className="flex items-center gap-1.5 rounded-full border border-cuero bg-white px-2.5 py-1 text-xs font-semibold text-tinta shadow-sm max-w-[130px]"
              title={`Jugando como ${currentPlayer.alias}`}
            >
              <span className="text-sm leading-none">{currentPlayer.avatar}</span>
              <span className="truncate">{currentPlayer.alias}</span>
            </div>
          )}

          {currentPlayer && (
            <button
              type="button"
              onClick={onOpenStandings}
              title="Ver Tabla de Posiciones de la Liga"
              aria-label="Ver Tabla de Posiciones"
              className="flex h-8 items-center gap-1 rounded-lg border border-cuero bg-white px-2 text-xs font-bold text-yerba transition hover:border-bombilla hover:bg-bombilla-claro"
            >
              <Trophy className="h-3.5 w-3.5 text-bombilla" />
              <span className="hidden sm:inline">Tabla</span>
            </button>
          )}

          <a
            href={YOUTUBE_PLAYLIST_URL}
            target="_blank"
            rel="noopener noreferrer"
            title="Playlist Raíz y Campo en YouTube"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-cuero bg-white text-calabaza transition hover:border-bombilla hover:bg-bombilla-claro"
          >
            <Music className="h-4 w-4" />
          </a>

          <button
            type="button"
            onClick={onOpenAdmin}
            title="Panel Admin (Nacho y Anita)"
            aria-label="Abrir panel de administrador"
            className={`flex h-8 w-8 items-center justify-center rounded-lg border transition ${
              isAdminUnlocked
                ? 'border-bombilla bg-bombilla text-white shadow-sm'
                : 'border-cuero bg-white text-calabaza hover:border-bombilla hover:text-tinta'
            }`}
          >
            {isAdminUnlocked ? (
              <ShieldCheck className="h-4 w-4" />
            ) : (
              <Lock className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
