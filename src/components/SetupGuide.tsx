import React from 'react';
import { Database, FileCode2, KeyRound } from 'lucide-react';

export const SetupGuide: React.FC = () => {
  return (
    <div className="mx-auto max-w-lg px-4 py-8">
      <div className="rounded-3xl border-2 border-cuero bg-white p-6 shadow-card space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-bombilla-claro text-calabaza border border-bombilla">
            <Database className="h-6 w-6" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-tinta">
              Falta configurar Supabase
            </h2>
            <p className="text-xs text-calabaza">
              Conectá tu proyecto de Supabase para habilitar el tiempo real.
            </p>
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-cuero bg-pergamino/60 p-4 text-xs text-tinta">
          <div className="flex items-start gap-2">
            <FileCode2 className="mt-0.5 h-4 w-4 shrink-0 text-yerba" />
            <div>
              <strong>1. Ejecutá el esquema SQL:</strong> Copiá el contenido de{' '}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono">
                supabase/schema.sql
              </code>{' '}
              en el SQL Editor de Supabase.
            </div>
          </div>

          <div className="flex items-start gap-2">
            <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-yerba" />
            <div>
              <strong>2. Variables de entorno:</strong> Creá un archivo{' '}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono">.env</code>{' '}
              basado en{' '}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono">
                .env.example
              </code>{' '}
              con <code className="font-mono">VITE_SUPABASE_URL</code> y{' '}
              <code className="font-mono">VITE_SUPABASE_PUBLISHABLE_KEY</code>.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
