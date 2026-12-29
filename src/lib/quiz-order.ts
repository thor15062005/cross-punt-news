import type { Question } from './quiz';

function shuffle<T>(values: T[]) {
  const shuffled = [...values];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function hasPattern(positions: number[]) {
  return positions.some((position, i) =>
    (i >= 2 && position === positions[i - 1] && position === positions[i - 2]) ||
    (i >= 3 && position === positions[i - 2] && positions[i - 1] === positions[i - 3]) ||
    (i >= 5 && position === positions[i - 3] && positions[i - 1] === positions[i - 4] &&
      positions[i - 2] === positions[i - 5])
  );
}

export function shuffleQuestions(questions: Question[]) {
  const shuffled = shuffle(questions);
  let choices: Question[];
  do {
    choices = shuffled.map(question => ({ ...question, choices: shuffle(question.choices) }));
  } while (hasPattern(choices.map(question => question.choices.indexOf(question.answer))));
  return choices;
}
