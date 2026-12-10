import { useEffect, useState } from 'react';
import {
  GraduationCap,
  Lightbulb,
  Network,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Layers,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

export default function StudyQuizCard({ data, onSelectCitation }) {
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  // Reset quiz & flashcard state whenever switching to another history item
  useEffect(() => {
    setSelectedAnswers({});
    setCardIndex(0);
    setIsFlipped(false);
  }, [data]);

  if (!data) return null;

  const prerequisites = data.prerequisites || [];
  const hierarchy = data.concept_hierarchy || [];
  const questions = data.quiz_questions || [];
  const flashcards = data.flashcards || [];

  const answeredCount = Object.keys(selectedAnswers).length;
  const correctCount = questions.reduce((acc, q, idx) => {
    return acc + (selectedAnswers[idx] === q.correct_index ? 1 : 0);
  }, 0);

  const activeCard = flashcards[cardIndex];

  const handleAnswer = (qIdx, optIdx) => {
    if (selectedAnswers[qIdx] !== undefined) return;
    setSelectedAnswers((prev) => ({ ...prev, [qIdx]: optIdx }));
  };

  return (
    <section className="mb-8 p-5 rounded-2xl bg-indigo-50/40 border border-indigo-200 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-indigo-900 uppercase tracking-wider flex items-center">
          <GraduationCap className="w-4 h-4 mr-2 text-indigo-600" />
          Study Companion
        </h3>
        {questions.length > 0 && answeredCount > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-800">
              Score: {correctCount}/{answeredCount}
            </span>
            <button
              type="button"
              onClick={() => setSelectedAnswers({})}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-900"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Quiz
            </button>
          </div>
        )}
      </div>

      {/* Prerequisites */}
      {prerequisites.length > 0 && (
        <div>
          <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-2.5 flex items-center">
            <Lightbulb className="w-3.5 h-3.5 mr-1.5 text-amber-500" />
            What You Need to Know First
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {prerequisites.map((item, idx) => (
              <div key={idx} className="p-3.5 rounded-xl bg-white border border-indigo-100 shadow-2xs">
                <p className="text-sm font-bold text-slate-800 mb-1">{item.concept}</p>
                <p className="text-xs text-slate-600 leading-relaxed">{item.explanation}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Concept Hierarchy */}
      {hierarchy.length > 0 && (
        <div>
          <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-2.5 flex items-center">
            <Network className="w-3.5 h-3.5 mr-1.5 text-indigo-600" />
            Concept Hierarchy
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {hierarchy.map((node, idx) => (
              <div key={idx} className="p-3.5 rounded-xl bg-white border border-slate-200">
                <p className="text-sm font-bold text-slate-800 mb-1.5">{node.topic}</p>
                <div className="flex flex-wrap gap-1.5">
                  {(node.subtopics || []).map((sub, sIdx) => (
                    <span
                      key={sIdx}
                      className="text-xs px-2 py-0.5 rounded-md bg-slate-100 text-slate-700"
                    >
                      {sub}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Interactive Flip Flashcards */}
      {flashcards.length > 0 && activeCard && (
        <div>
          <div className="flex items-center justify-between mb-2.5">
            <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center">
              <Layers className="w-3.5 h-3.5 mr-1.5 text-indigo-600" />
              Active-Recall Flashcards ({cardIndex + 1} / {flashcards.length})
            </h4>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={cardIndex === 0}
                onClick={() => {
                  setCardIndex((i) => Math.max(0, i - 1));
                  setIsFlipped(false);
                }}
                className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:border-indigo-300 disabled:opacity-40"
                aria-label="Previous flashcard"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={cardIndex === flashcards.length - 1}
                onClick={() => {
                  setCardIndex((i) => Math.min(flashcards.length - 1, i + 1));
                  setIsFlipped(false);
                }}
                className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:border-indigo-300 disabled:opacity-40"
                aria-label="Next flashcard"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsFlipped((prev) => !prev)}
            className={`w-full text-left p-5 rounded-2xl border-2 transition-all min-h-[120px] flex flex-col justify-between ${
              isFlipped
                ? 'bg-indigo-600 border-indigo-600 text-white'
                : 'bg-white border-indigo-200 hover:border-indigo-400 text-slate-800'
            }`}
          >
            <span
              className={`text-[11px] font-bold uppercase tracking-wider ${
                isFlipped ? 'text-indigo-200' : 'text-indigo-600'
              }`}
            >
              {isFlipped ? 'Answer — Click to flip back' : 'Prompt — Click to reveal answer'}
            </span>
            <p className="text-base font-semibold my-2 leading-snug">
              {isFlipped ? activeCard.back : activeCard.front}
            </p>
          </button>
        </div>
      )}

      {/* Interactive Self-Quiz MCQs */}
      {questions.length > 0 && (
        <div className="space-y-3">
          <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wider">
            Self-Check Quiz
          </h4>
          {questions.map((q, qIdx) => {
            const picked = selectedAnswers[qIdx];
            const isAnswered = picked !== undefined;
            return (
              <div key={qIdx} className="p-4 rounded-xl bg-white border border-slate-200 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-bold text-slate-800">
                    {qIdx + 1}. {q.question}
                  </p>
                  {q.paragraph_id && (
                    <button
                      type="button"
                      onClick={() => onSelectCitation(q.paragraph_id)}
                      className="text-xs font-bold px-2 py-0.5 rounded-md bg-blue-100 text-blue-700 hover:bg-blue-600 hover:text-white shrink-0"
                    >
                      P{q.paragraph_id}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(q.options || []).map((opt, optIdx) => {
                    const isCorrect = optIdx === q.correct_index;
                    const isPicked = picked === optIdx;

                    let btnClass =
                      'border-slate-200 bg-slate-50 hover:border-indigo-300 hover:bg-indigo-50/40 text-slate-700';
                    if (isAnswered) {
                      if (isCorrect) {
                        btnClass = 'border-emerald-400 bg-emerald-50 text-emerald-900 font-semibold';
                      } else if (isPicked) {
                        btnClass = 'border-rose-400 bg-rose-50 text-rose-900';
                      } else {
                        btnClass = 'border-slate-100 bg-slate-50/50 text-slate-400';
                      }
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={isAnswered}
                        onClick={() => handleAnswer(qIdx, optIdx)}
                        className={`text-left text-xs sm:text-sm px-3 py-2.5 rounded-xl border transition-all flex items-center justify-between gap-2 ${btnClass}`}
                      >
                        <span>{opt}</span>
                        {isAnswered && isCorrect && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        )}
                        {isAnswered && isPicked && !isCorrect && (
                          <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {isAnswered && q.explanation && (
                  <p className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-lg p-2.5">
                    <span className="font-bold text-slate-700">Why: </span>
                    {q.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}