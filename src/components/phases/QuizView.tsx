import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Award, CheckCircle2, Clock, Sparkles, Timer } from 'lucide-react';
import { QUIZ_QUESTIONS } from '../../data/quizQuestions';
import {
  clearQuizProgress,
  getSavedQuizProgress,
  saveQuizProgress,
} from '../../lib/storage';
import { supabase } from '../../lib/supabase';
import { formatSeconds } from '../../lib/tournamentUtils';
import { Player } from '../../types/tournament';

interface QuizViewProps {
  currentPlayer: Player;
  players: Player[];
}

const OPTION_LETTERS = ['A', 'B', 'C'] as const;

export const QuizView: React.FC<QuizViewProps> = ({
  currentPlayer,
  players,
}) => {
  const saved = useMemo(
    () => getSavedQuizProgress(currentPlayer.id),
    [currentPlayer.id]
  );

  const [currentIndex, setCurrentIndex] = useState<number>(
    saved?.currentIndex ?? 0
  );
  const [answers, setAnswers] = useState<Record<number, number>>(
    saved?.answers ?? {}
  );
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [elapsedLiveMs, setElapsedLiveMs] = useState<number>(0);

  const startMsRef = useRef<number>(
    currentPlayer.quiz_started_at
      ? new Date(currentPlayer.quiz_started_at).getTime()
      : Date.now()
  );
  const startRecordedRef = useRef<boolean>(Boolean(currentPlayer.quiz_started_at));
  const autoSubmitRef = useRef<boolean>(false);

  const isFinished = Boolean(currentPlayer.quiz_finished_at);

  const submitFinalQuiz = async (finalAnswers: Record<number, number>) => {
    setSubmitting(true);
    setSubmitError(null);

    const finishedAt = new Date();
    const startMs = currentPlayer.quiz_started_at
      ? new Date(currentPlayer.quiz_started_at).getTime()
      : startMsRef.current;
    const totalTimeMs = Math.max(100, finishedAt.getTime() - startMs);

    const finalScore = QUIZ_QUESTIONS.reduce((acc, q) => {
      return acc + (finalAnswers[q.id] === q.correctIndex ? 1 : 0);
    }, 0);
    const earnedPoints = finalScore * 10;

    const { data, error } = await supabase
      .from('players')
      .update({
        quiz_started_at:
          currentPlayer.quiz_started_at ?? new Date(startMs).toISOString(),
        quiz_finished_at: finishedAt.toISOString(),
        quiz_time_ms: totalTimeMs,
        quiz_score: finalScore,
        points: earnedPoints,
      })
      .eq('id', currentPlayer.id)
      .select('*')
      .single();

    if (error || !data) {
      setSubmitError(
        'Error al guardar tus respuestas. Tocá de nuevo para reintentar.'
      );
      setSelectedOption(null);
      setSubmitting(false);
      return false;
    }

    clearQuizProgress(currentPlayer.id);
    setSubmitting(false);
    return true;
  };

  // Si recargó habiendo completado las 11 preguntas en localStorage pero sin quiz_finished_at en Supabase, reenviar
  useEffect(() => {
    if (isFinished || autoSubmitRef.current) return;
    const allAnswered = QUIZ_QUESTIONS.every(
      (q) => typeof answers[q.id] === 'number'
    );
    if (allAnswered) {
      autoSubmitRef.current = true;
      submitFinalQuiz(answers).then((ok) => {
        if (!ok) {
          autoSubmitRef.current = false;
        }
      });
    }
  }, [isFinished, currentPlayer.id]);

  // Registrar quiz_started_at apenas el jugador arranca la pregunta 1
  useEffect(() => {
    if (isFinished) return;

    if (currentPlayer.quiz_started_at) {
      startMsRef.current = new Date(currentPlayer.quiz_started_at).getTime();
      startRecordedRef.current = true;
      return;
    }

    if (!startRecordedRef.current) {
      startRecordedRef.current = true;
      const nowIso = new Date().toISOString();
      startMsRef.current = new Date(nowIso).getTime();
      supabase
        .from('players')
        .update({ quiz_started_at: nowIso })
        .eq('id', currentPlayer.id)
        .is('quiz_started_at', null)
        .then(({ error }) => {
          if (error) {
            startRecordedRef.current = false;
          }
        });
    }
  }, [currentPlayer.id, currentPlayer.quiz_started_at, isFinished]);

  // Cronómetro en vivo mientras responde
  useEffect(() => {
    if (isFinished) return;
    const interval = window.setInterval(() => {
      setElapsedLiveMs(Math.max(0, Date.now() - startMsRef.current));
    }, 100);
    return () => window.clearInterval(interval);
  }, [isFinished]);

  const finishedPlayers = useMemo(
    () =>
      players
        .filter((p) => Boolean(p.quiz_finished_at))
        .sort(
          (a, b) =>
            new Date(a.quiz_finished_at!).getTime() -
            new Date(b.quiz_finished_at!).getTime()
        ),
    [players]
  );

  const pendingPlayers = useMemo(
    () => players.filter((p) => !p.quiz_finished_at),
    [players]
  );

  const handleSelectOption = async (optionIndex: number) => {
    if (selectedOption !== null || submitting || isFinished) return;

    const question = QUIZ_QUESTIONS[currentIndex];
    setSelectedOption(optionIndex);
    setSubmitError(null);

    const updatedAnswers: Record<number, number> = {
      ...answers,
      [question.id]: optionIndex,
    };
    setAnswers(updatedAnswers);

    const isLastQuestion = currentIndex === QUIZ_QUESTIONS.length - 1;

    if (!isLastQuestion) {
      const nextIndex = currentIndex + 1;
      saveQuizProgress(currentPlayer.id, {
        currentIndex: nextIndex,
        answers: updatedAnswers,
      });

      window.setTimeout(() => {
        setSelectedOption(null);
        setCurrentIndex(nextIndex);
      }, 220);
      return;
    }

    // Última pregunta: guardar progreso por si falla la red y enviar resultado a Supabase
    saveQuizProgress(currentPlayer.id, {
      currentIndex,
      answers: updatedAnswers,
    });
    await submitFinalQuiz(updatedAnswers);
  };

  if (isFinished) {
    return (
      <div className="space-y-5 animate-pop-in">
        {/* Tarjeta de resultado propio */}
        <div className="rounded-3xl border-2 border-yerba bg-white p-6 text-center shadow-card">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-bombilla bg-bombilla-claro text-yerba">
            <Award className="h-8 w-8 text-bombilla" />
          </div>

          <span className="criollo-stamp inline-block rounded-full bg-yerba-suave px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-yerba">
            ¡Trivia Completada!
          </span>

          <h2 className="mt-2 font-display text-2xl font-bold text-tinta">
            ¡Buen trabajo, {currentPlayer.alias}!
          </h2>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-cuero bg-pergamino/60 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-calabaza">
                Puntaje
              </p>
              <p className="mt-0.5 font-display text-3xl font-extrabold text-yerba">
                {currentPlayer.quiz_score}
                <span className="text-base font-semibold text-calabaza"> / 11</span>
              </p>
            </div>

            <div className="rounded-2xl border border-cuero bg-pergamino/60 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-calabaza">
                Tu Tiempo
              </p>
              <p className="mt-0.5 font-display text-3xl font-extrabold text-tinta">
                {formatSeconds(currentPlayer.quiz_time_ms)}
              </p>
            </div>
          </div>

          <p className="mt-4 flex items-center justify-center gap-1.5 text-xs font-semibold text-calabaza">
            <Clock className="h-3.5 w-3.5 animate-pulse text-yerba" />
            Esperando a que terminen los demás cebadores ({finishedPlayers.length}/
            {players.length})...
          </p>
        </div>

        {/* Quiénes ya terminaron */}
        <div className="rounded-3xl border-2 border-cuero bg-white p-5 shadow-card">
          <h3 className="mb-3 font-display text-base font-bold text-tinta">
            Cebadores que ya terminaron ({finishedPlayers.length})
          </h3>
          <div className="space-y-2">
            {finishedPlayers.map((p) => (
              <div
                key={p.id}
                className={`flex items-center justify-between rounded-2xl border px-3.5 py-2 ${
                  p.id === currentPlayer.id
                    ? 'border-yerba bg-yerba-suave'
                    : 'border-cuero bg-pergamino/40'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-lg">{p.avatar}</span>
                  <span className="truncate text-sm font-bold text-tinta">
                    {p.alias}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0 text-xs font-bold">
                  <span className="rounded-full bg-white px-2 py-0.5 text-yerba border border-yerba/20">
                    {p.quiz_score}/11
                  </span>
                  <span className="font-mono text-calabaza">
                    {formatSeconds(p.quiz_time_ms)}
                  </span>
                  <CheckCircle2 className="h-4 w-4 text-yerba" />
                </div>
              </div>
            ))}
          </div>

          {pendingPlayers.length > 0 && (
            <p className="mt-3 text-xs text-calabaza/80">
              Todavía respondiendo:{' '}
              {pendingPlayers.map((p) => `${p.avatar} ${p.alias}`).join(', ')}
            </p>
          )}
        </div>
      </div>
    );
  }

  const question = QUIZ_QUESTIONS[currentIndex];
  const progressPct = ((currentIndex + 1) / QUIZ_QUESTIONS.length) * 100;

  return (
    <div className="space-y-4 animate-pop-in">
      {/* Cabecera de progreso y cronómetro */}
      <div className="rounded-2xl border border-cuero bg-white px-4 py-3 shadow-sm">
        <div className="flex items-center justify-between text-xs font-bold">
          <span className="inline-flex items-center gap-1.5 text-yerba">
            <Sparkles className="h-3.5 w-3.5 text-bombilla" />
            Pregunta {currentIndex + 1} de {QUIZ_QUESTIONS.length}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-pergamino px-2.5 py-0.5 font-mono text-calabaza border border-cuero">
            <Timer className="h-3.5 w-3.5 text-yerba" />
            {(elapsedLiveMs / 1000).toFixed(1)}s
          </span>
        </div>

        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-pergamino">
          <div
            className="h-full rounded-full bg-yerba transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Pregunta actual (sin scroll, compacta y legible) */}
      <div
        key={question.id}
        className="rounded-3xl border-2 border-cuero bg-white p-5 shadow-card animate-pop-in"
      >
        <h2 className="font-display text-lg font-bold leading-snug text-tinta sm:text-xl">
          {question.question}
        </h2>

        <div className="mt-4 space-y-2.5">
          {question.options.map((opt, idx) => {
            const isPicked = selectedOption === idx;
            return (
              <button
                key={idx}
                type="button"
                disabled={submitting || selectedOption !== null}
                onClick={() => handleSelectOption(idx)}
                className={`btn-tactile flex w-full items-start gap-3 rounded-2xl border-2 p-3.5 text-left transition ${
                  isPicked
                    ? 'border-yerba bg-yerba text-white shadow-stamp'
                    : 'border-cuero bg-pergamino/50 text-tinta hover:border-bombilla hover:bg-bombilla-claro/60'
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                    isPicked
                      ? 'bg-bombilla text-white'
                      : 'border border-cuero bg-white text-calabaza'
                  }`}
                >
                  {OPTION_LETTERS[idx]}
                </span>
                <span className="text-sm font-semibold leading-snug">{opt}</span>
              </button>
            );
          })}
        </div>

        {submitError && (
          <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
            {submitError}
          </div>
        )}
      </div>
    </div>
  );
};
