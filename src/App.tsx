import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, RefreshCw, X } from 'lucide-react';
import { AdminDrawer } from './components/AdminDrawer';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { OnboardingModal } from './components/OnboardingModal';
import { PhaseProgress } from './components/PhaseProgress';
import { SetupGuide } from './components/SetupGuide';
import { FinalView } from './components/phases/FinalView';
import { LobbyView } from './components/phases/LobbyView';
import { PodiumView } from './components/phases/PodiumView';
import { QuizView } from './components/phases/QuizView';
import { RankingView } from './components/phases/RankingView';
import { SensorialView } from './components/phases/SensorialView';
import { VelocidadView } from './components/phases/VelocidadView';
import { VotingRoundView } from './components/phases/VotingRoundView';
import { useTournamentRealtime } from './hooks/useTournamentRealtime';
import {
  clearPlayerSession,
  getSavedPlayerId,
  savePlayerSession,
} from './lib/storage';
import { isSupabaseConfigured } from './lib/supabase';
import { Player } from './types/tournament';

const ADMIN_UNLOCKED_KEY = 'torneo_matero_admin_unlocked';

export const App: React.FC = () => {
  const {
    gameState,
    players,
    matches,
    votes,
    loading,
    error,
    connectionState,
    refreshAll,
    upsertPlayer,
  } = useTournamentRealtime();

  const [playerId, setPlayerId] = useState<string | null>(() =>
    getSavedPlayerId()
  );
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isStandingsOpen, setIsStandingsOpen] = useState(false);
  const [isAdminUnlocked, setIsAdminUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(ADMIN_UNLOCKED_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const handleUnlockAdmin = () => {
    try {
      sessionStorage.setItem(ADMIN_UNLOCKED_KEY, 'true');
    } catch {
      // Ignorar errores de almacenamiento
    }
    setIsAdminUnlocked(true);
  };

  const currentPlayer = useMemo(
    () => players.find((p) => p.id === playerId) || null,
    [players, playerId]
  );

  // Si el jugador guardado fue borrado (por reinicio de torneo), limpiar sesión local
  useEffect(() => {
    if (!loading && !error && playerId && !currentPlayer && isSupabaseConfigured) {
      clearPlayerSession();
      setPlayerId(null);
    }
  }, [loading, error, playerId, currentPlayer]);

  // Si el jugador ya tiene sesión válida y está en /login (u otra ruta), navegar a "/"
  useEffect(() => {
    if (currentPlayer && window.location.pathname !== '/') {
      window.history.replaceState(null, '', '/');
    }
  }, [currentPlayer]);

  const handleJoined = (player: Player) => {
    savePlayerSession(player.id, player.alias);
    upsertPlayer(player);
    setPlayerId(player.id);
    if (window.location.pathname !== '/') {
      window.history.replaceState(null, '', '/');
    }
  };

  const renderPhaseContent = () => {
    if (!isSupabaseConfigured) {
      return <SetupGuide />;
    }

    if (loading) {
      return (
        <div className="flex min-h-[55vh] flex-col items-center justify-center gap-3 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-cuero bg-white shadow-card">
            <Loader2 className="h-7 w-7 animate-spin text-yerba" />
          </div>
          <p className="font-display text-lg font-bold text-tinta">
            Calentando el agua...
          </p>
          <p className="text-xs text-calabaza">
            Sincronizando Torneo Matero en vivo
          </p>
        </div>
      );
    }

    if (error && players.length === 0) {
      return (
        <div className="mx-auto max-w-md py-8">
          <div className="rounded-3xl border-2 border-red-200 bg-white p-6 text-center shadow-card space-y-3">
            <p className="font-display text-lg font-bold text-tinta">
              No pudimos conectar con la ronda
            </p>
            <p className="text-xs text-red-700">{error}</p>
            <button
              type="button"
              onClick={refreshAll}
              className="btn-tactile inline-flex items-center gap-2 rounded-2xl bg-yerba px-4 py-2.5 text-xs font-extrabold text-white shadow-stamp"
            >
              <RefreshCw className="h-4 w-4" /> Reintentar
            </button>
          </div>
        </div>
      );
    }

    if (!currentPlayer) {
      return (
        <OnboardingModal existingPlayers={players} onJoined={handleJoined} />
      );
    }

    switch (gameState.phase) {
      case 'LOBBY':
        return <LobbyView players={players} currentPlayer={currentPlayer} />;
      case 'QUIZ':
        return <QuizView currentPlayer={currentPlayer} players={players} />;
      case 'RANKING':
        return <RankingView players={players} currentPlayer={currentPlayer} />;
      case 'ROUND_MONTANA':
      case 'ROUND_SONORIDAD':
        return (
          <VotingRoundView
            round={gameState.phase}
            gameState={gameState}
            players={players}
            matches={matches}
            votes={votes}
            currentPlayer={currentPlayer}
          />
        );
      case 'ROUND_VELOCIDAD':
        return (
          <VelocidadView
            gameState={gameState}
            players={players}
            matches={matches}
            currentPlayer={currentPlayer}
            isAdminUnlocked={isAdminUnlocked}
          />
        );
      case 'ROUND_SENSORIAL':
        return (
          <SensorialView
            gameState={gameState}
            players={players}
            matches={matches}
            votes={votes}
            currentPlayer={currentPlayer}
          />
        );
      case 'ROUND_FINAL':
        return (
          <FinalView
            gameState={gameState}
            players={players}
            matches={matches}
            votes={votes}
            currentPlayer={currentPlayer}
            isAdminUnlocked={isAdminUnlocked}
          />
        );
      case 'PODIUM':
        return (
          <PodiumView
            gameState={gameState}
            players={players}
            matches={matches}
          />
        );
      default:
        return <LobbyView players={players} currentPlayer={currentPlayer} />;
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-pergamino text-tinta">
      <Header
        currentPlayer={currentPlayer}
        isAdminUnlocked={isAdminUnlocked}
        onOpenAdmin={() => setIsAdminOpen(true)}
        onOpenStandings={() => setIsStandingsOpen(true)}
        connectionState={connectionState}
      />

      {isSupabaseConfigured && !loading && (
        <PhaseProgress currentPhase={gameState.phase} />
      )}

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-5">
        {renderPhaseContent()}
      </main>

      <Footer />

      <AdminDrawer
        isOpen={isAdminOpen}
        isUnlocked={isAdminUnlocked}
        onUnlock={handleUnlockAdmin}
        onClose={() => setIsAdminOpen(false)}
        gameState={gameState}
        players={players}
        matches={matches}
        votes={votes}
        onRefresh={refreshAll}
      />

      {isStandingsOpen && currentPlayer && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center p-0 sm:p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-3xl sm:rounded-3xl border-2 border-cuero bg-pergamino p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-calabaza">
                Tabla de Posiciones en Vivo
              </span>
              <button
                type="button"
                onClick={() => setIsStandingsOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-cuero bg-white text-tinta hover:bg-cuero/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <RankingView players={players} currentPlayer={currentPlayer} />
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
