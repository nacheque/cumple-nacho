const PLAYER_ID_KEY = 'torneo_matero_player_id';
const PLAYER_ALIAS_KEY = 'torneo_matero_player_alias';
const QUIZ_PROGRESS_PREFIX = 'torneo_matero_quiz_';

export interface LocalQuizProgress {
  currentIndex: number;
  answers: Record<number, number>;
}

export function getSavedPlayerId(): string | null {
  try {
    return localStorage.getItem(PLAYER_ID_KEY);
  } catch {
    return null;
  }
}

export function savePlayerSession(playerId: string, alias: string): void {
  try {
    localStorage.setItem(PLAYER_ID_KEY, playerId);
    localStorage.setItem(PLAYER_ALIAS_KEY, alias);
  } catch {
    // Ignorar errores de cuota/modo privado
  }
}

export function clearPlayerSession(): void {
  try {
    const pid = localStorage.getItem(PLAYER_ID_KEY);
    if (pid) {
      localStorage.removeItem(`${QUIZ_PROGRESS_PREFIX}${pid}`);
    }
    localStorage.removeItem(PLAYER_ID_KEY);
    localStorage.removeItem(PLAYER_ALIAS_KEY);
  } catch {
    // Ignorar
  }
}

export function getSavedQuizProgress(playerId: string): LocalQuizProgress | null {
  try {
    const raw = localStorage.getItem(`${QUIZ_PROGRESS_PREFIX}${playerId}`);
    if (!raw) return null;
    return JSON.parse(raw) as LocalQuizProgress;
  } catch {
    return null;
  }
}

export function saveQuizProgress(playerId: string, progress: LocalQuizProgress): void {
  try {
    localStorage.setItem(`${QUIZ_PROGRESS_PREFIX}${playerId}`, JSON.stringify(progress));
  } catch {
    // Ignorar
  }
}

export function clearQuizProgress(playerId: string): void {
  try {
    localStorage.removeItem(`${QUIZ_PROGRESS_PREFIX}${playerId}`);
  } catch {
    // Ignorar
  }
}
