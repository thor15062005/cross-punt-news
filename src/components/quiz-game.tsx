'use client';

import { useState } from 'react';
import type { Question } from '@/lib/quiz';
import { shuffleQuestions } from '@/lib/quiz-order';

export default function QuizGame({ questions: initial }: { questions: Question[] }) {
  const [questions, setQuestions] = useState(initial);
  const [answers, setAnswers] = useState<string[]>([]);
  const [step, setStep] = useState(0);
  const current = questions[step];
  const selected = answers[step];
  const score = answers.filter((answer, index) => answer === questions[index].answer).length;

  if (!current) {
    return (
      <div className="quiz-game" aria-live="polite">
        <h2>Je scoort {score} op {questions.length}</h2>
        <button className="quiz-next" onClick={() => {
          setQuestions(shuffleQuestions(initial));
          setAnswers([]);
          setStep(0);
        }}>Opnieuw spelen</button>
      </div>
    );
  }

  return (
    <div className="quiz-game">
      <div aria-live="polite">
        <p className="quiz-progress">Vraag {step + 1} van {questions.length} · {score} juist</p>
        <h2>{current.text}</h2>
      </div>
      <div className="quiz-answers">
        {current.choices.map(choice => (
          <button key={choice} disabled={!!selected}
            className={selected && choice === current.answer ? 'correct' : selected === choice ? 'incorrect' : ''}
            onClick={() => setAnswers([...answers, choice])}>
            {choice}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {selected && (
          <p className="quiz-feedback">
            <strong>{selected === current.answer ? 'Juist!' : `Het juiste antwoord is ${current.answer}.`}</strong>{' '}
            {current.explanation}
          </p>
        )}
      </div>
      {selected && (
        <button className="quiz-next" onClick={() => setStep(step + 1)}>
          {step === questions.length - 1 ? 'Bekijk je score' : 'Volgende vraag'}
        </button>
      )}
    </div>
  );
}
