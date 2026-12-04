import React, { useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import { PHASE_STEPS } from '../data/quizQuestions';
import { Phase } from '../types/tournament';

interface PhaseProgressProps {
  currentPhase: Phase;
}

export const PhaseProgress: React.FC<PhaseProgressProps> = ({ currentPhase }) => {
  const activeRef = useRef<HTMLDivElement | null>(null);
  const currentIndex = PHASE_STEPS.findIndex((s) => s.phase === currentPhase);

  useEffect(() => {
    activeRef.current?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [currentPhase]);

  return (
    <div className="border-b border-cuero/70 bg-white/75 backdrop-blur-sm">
      <div className="mx-auto max-w-2xl px-3 py-2">
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
          {PHASE_STEPS.map((step, index) => {
            const isDone = index < currentIndex;
            const isCurrent = index === currentIndex;

            return (
              <div
                key={step.phase}
                ref={isCurrent ? activeRef : undefined}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold transition-all ${
                  isCurrent
                    ? 'border border-yerba bg-yerba text-white shadow-sm'
                    : isDone
                      ? 'border border-yerba/30 bg-yerba-suave text-yerba'
                      : 'border border-cuero/80 bg-pergamino/60 text-calabaza/70'
                }`}
              >
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] ${
                    isCurrent
                      ? 'bg-bombilla text-white'
                      : isDone
                        ? 'bg-yerba text-white'
                        : 'bg-cuero/60 text-calabaza'
                  }`}
                >
                  {isDone ? <Check className="h-2.5 w-2.5" /> : index + 1}
                </span>
                <span>{step.shortLabel}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
