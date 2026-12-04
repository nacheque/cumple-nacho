import React from 'react';
import { ExternalLink, Music } from 'lucide-react';
import { YOUTUBE_PLAYLIST_URL } from '../data/quizQuestions';

export const Footer: React.FC = () => {
  return (
    <footer className="mt-8 border-t border-cuero/80 bg-white/60 py-4 text-center">
      <div className="mx-auto flex max-w-2xl flex-col items-center justify-between gap-2 px-4 sm:flex-row">
        <p className="text-xs font-medium text-calabaza">
          🧉 Torneo Matero — Cumple de Nacho
        </p>

        <a
          href={YOUTUBE_PLAYLIST_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full border border-cuero bg-pergamino px-3 py-1 text-xs font-semibold text-calabaza transition hover:border-bombilla hover:bg-bombilla-claro hover:text-tinta"
        >
          <Music className="h-3.5 w-3.5 text-yerba" />
          <span>Playlist: Raíz y Campo</span>
          <ExternalLink className="h-3 w-3 opacity-70" />
        </a>
      </div>
    </footer>
  );
};
