import React, { useState } from 'react';
import { QrCode, Sparkles, UserPlus } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { MATERO_AVATARS } from '../data/quizQuestions';
import { supabase } from '../lib/supabase';
import { Player } from '../types/tournament';

const OFFICIAL_TOURNAMENT_URL = 'https://cumple-nacho.vercel.app/';

interface OnboardingModalProps {
  existingPlayers: Player[];
  onJoined: (player: Player) => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  existingPlayers,
  onJoined,
}) => {
  const [alias, setAlias] = useState('');
  const [avatar, setAvatar] = useState<string>(MATERO_AVATARS[0]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const cleaned = alias.trim();

    if (cleaned.length < 2) {
      setError('Elegí un alias de al menos 2 letras para anotarte.');
      return;
    }

    if (cleaned.length > 24) {
      setError('El alias no puede superar los 24 caracteres.');
      return;
    }

    const duplicate = existingPlayers.some(
      (p) => p.alias.trim().toLowerCase() === cleaned.toLowerCase()
    );
    if (duplicate) {
      setError('Ese alias ya está en uso en la ronda. Probá con otro.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const { data, error: insertError } = await supabase
        .from('players')
        .insert({
          alias: cleaned,
          avatar,
        })
        .select('*')
        .single();

      if (insertError) {
        if (insertError.code === '23505') {
          setError('Ese alias ya lo eligió otro cebador. ¡Probá otro!');
        } else {
          setError(insertError.message);
        }
        return;
      }

      if (data) {
        onJoined(data as Player);
      } else {
        setError('No recibimos confirmación del registro. Reintentá.');
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No pudimos registrarte. Reintentá.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-5 px-4 py-6 animate-pop-in">
      <div className="overflow-hidden rounded-3xl border-2 border-cuero bg-white shadow-card">
        {/* Banner superior */}
        <div className="relative bg-yerba px-6 py-6 text-center text-white">
          <div className="mx-auto mb-2 inline-flex items-center gap-1.5 rounded-full border border-bombilla/70 bg-yerba-oscuro/70 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-bombilla-claro">
            <Sparkles className="h-3.5 w-3.5 text-bombilla" />
            Cumple de Nacho
          </div>
          <h2 className="font-display text-2xl font-bold">
            ¡Bienvenido al Torneo Matero!
          </h2>
          <p className="mt-1 text-sm text-yerba-suave/90">
            Elegí tu escudo y tu alias de cebador para entrar a la competencia en vivo.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          <div>
            <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-calabaza">
              1. Tu Emoji Matero
            </label>
            <div className="grid grid-cols-6 gap-2">
              {MATERO_AVATARS.map((emoji) => {
                const selected = avatar === emoji;
                return (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setAvatar(emoji)}
                    className={`btn-tactile flex h-12 items-center justify-center rounded-2xl border-2 text-2xl transition ${
                      selected
                        ? 'border-yerba bg-yerba-suave ring-2 ring-yerba/25 scale-105'
                        : 'border-cuero bg-pergamino/60 hover:border-bombilla'
                    }`}
                  >
                    {emoji}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="alias-input"
              className="mb-2 block text-xs font-bold uppercase tracking-wider text-calabaza"
            >
              2. Tu Alias Único
            </label>
            <input
              id="alias-input"
              type="text"
              value={alias}
              onChange={(e) => {
                setAlias(e.target.value);
                if (error) setError(null);
              }}
              maxLength={24}
              placeholder="Ej: El Tano, Cebadora Pro..."
              autoFocus
              className="w-full rounded-2xl border-2 border-cuero bg-pergamino/50 px-4 py-3 text-base font-semibold text-tinta placeholder:text-calabaza/50 focus:border-yerba focus:bg-white focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="btn-tactile flex w-full items-center justify-center gap-2 rounded-2xl bg-yerba px-5 py-3.5 text-base font-bold text-white shadow-stamp transition hover:bg-yerba-hoja disabled:opacity-60"
          >
            <UserPlus className="h-5 w-5" />
            <span>{submitting ? 'Anotando cebador...' : 'Entrar a la Ronda'}</span>
          </button>

          <p className="text-center text-xs text-calabaza/80">
            Tu sesión queda guardada en este celular por si refrescás la página.
          </p>
        </form>
      </div>

      {/* Tarjeta QR oficial visible antes de registrarse */}
      <div className="rounded-3xl border-2 border-cuero bg-white p-5 text-center shadow-card">
        <div className="mb-2 flex items-center justify-center gap-1.5">
          <QrCode className="h-4 w-4 text-[#264E28]" />
          <h3 className="font-display text-base font-bold text-tinta">
            Sumá más cebadores
          </h3>
        </div>
        <p className="mb-4 text-xs text-calabaza">
          Escaneá este QR desde otro celu para entrar directo al torneo
        </p>

        <div className="mx-auto inline-flex items-center justify-center rounded-2xl border-2 border-[#264E28]/20 bg-white p-3.5 shadow-sm">
          <div className="relative inline-flex items-center justify-center">
            <QRCodeSVG
              value={OFFICIAL_TOURNAMENT_URL}
              size={196}
              bgColor="#FFFFFF"
              fgColor="#264E28"
              level="H"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#264E28] bg-white shadow-sm"
            >
              <span className="text-xl leading-none">🧉</span>
            </div>
          </div>
        </div>

        <p className="mt-3 font-mono text-[11px] font-bold text-[#264E28]">
          cumple-nacho.vercel.app
        </p>
      </div>
    </div>
  );
};
