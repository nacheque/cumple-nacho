import { useCallback, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { GameState, Match, Player, Vote } from '../types/tournament';

export type ConnectionState = 'connecting' | 'live' | 'reconnecting' | 'unconfigured';

const DEFAULT_GAME_STATE: GameState = {
  id: 1,
  phase: 'LOBBY',
  active_match_id: null,
  timer_status: 'IDLE',
  timer_started_at: null,
  timer_player_id: null,
  timer_final_ms: null,
  final_hold_started_at: null,
  champion_id: null,
  updated_at: new Date().toISOString(),
};

export function useTournamentRealtime() {
  const [gameState, setGameState] = useState<GameState>(DEFAULT_GAME_STATE);
  const [players, setPlayers] = useState<Player[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [votes, setVotes] = useState<Vote[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>(
    isSupabaseConfigured ? 'connecting' : 'unconfigured'
  );

  const fetchAll = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      setConnectionState('unconfigured');
      return;
    }

    try {
      const [stateRes, playersRes, matchesRes, votesRes] = await Promise.all([
        supabase.from('game_state').select('*').eq('id', 1).maybeSingle(),
        supabase.from('players').select('*').order('created_at', { ascending: true }),
        supabase.from('matches').select('*').order('match_order', { ascending: true }),
        supabase.from('votes').select('*').order('created_at', { ascending: true }),
      ]);

      if (stateRes.error) throw stateRes.error;
      if (playersRes.error) throw playersRes.error;
      if (matchesRes.error) throw matchesRes.error;
      if (votesRes.error) throw votesRes.error;

      if (stateRes.data) {
        setGameState(stateRes.data as GameState);
      }
      setPlayers((playersRes.data || []) as Player[]);
      setMatches((matchesRes.data || []) as Match[]);
      setVotes((votesRes.data || []) as Vote[]);
      setError(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Error al conectar con Supabase';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    const channel = supabase
      .channel('torneo-matero-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'game_state' },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            setGameState(payload.new as GameState);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'players' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const incoming = payload.new as Player;
            setPlayers((prev) =>
              prev.some((p) => p.id === incoming.id)
                ? prev.map((p) => (p.id === incoming.id ? incoming : p))
                : [...prev, incoming]
            );
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as Player;
            setPlayers((prev) =>
              prev.map((p) => (p.id === updated.id ? updated : p))
            );
          } else if (payload.eventType === 'DELETE') {
            const deletedId = (payload.old as Partial<Player>).id;
            if (deletedId) {
              setPlayers((prev) => prev.filter((p) => p.id !== deletedId));
            } else {
              fetchAll();
            }
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'matches' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const incoming = payload.new as Match;
            setMatches((prev) =>
              prev.some((m) => m.id === incoming.id)
                ? prev.map((m) => (m.id === incoming.id ? incoming : m))
                : [...prev, incoming].sort((a, b) => a.match_order - b.match_order)
            );
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as Match;
            setMatches((prev) =>
              prev.map((m) => (m.id === updated.id ? updated : m))
            );
          } else if (payload.eventType === 'DELETE') {
            const deletedId = (payload.old as Partial<Match>).id;
            if (deletedId) {
              setMatches((prev) => prev.filter((m) => m.id !== deletedId));
            } else {
              fetchAll();
            }
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'votes' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const incoming = payload.new as Vote;
            setVotes((prev) =>
              prev.some((v) => v.id === incoming.id) ? prev : [...prev, incoming]
            );
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as Vote;
            setVotes((prev) =>
              prev.map((v) => (v.id === updated.id ? updated : v))
            );
          } else if (payload.eventType === 'DELETE') {
            const deletedId = (payload.old as Partial<Vote>).id;
            if (deletedId) {
              setVotes((prev) => prev.filter((v) => v.id !== deletedId));
            } else {
              fetchAll();
            }
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setConnectionState('live');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setConnectionState('reconnecting');
        }
      });

    // Sincronizar al volver a abrir la pestaña o desbloquear el celular
    const handleResume = () => {
      if (document.visibilityState === 'visible') {
        fetchAll();
      }
    };

    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('online', fetchAll);

    return () => {
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('online', fetchAll);
      supabase.removeChannel(channel);
    };
  }, [fetchAll]);

  const upsertPlayer = useCallback((player: Player) => {
    setPlayers((prev) =>
      prev.some((p) => p.id === player.id)
        ? prev.map((p) => (p.id === player.id ? player : p))
        : [...prev, player]
    );
  }, []);

  return {
    gameState,
    players,
    matches,
    votes,
    loading,
    error,
    connectionState,
    refreshAll: fetchAll,
    upsertPlayer,
  };
}
