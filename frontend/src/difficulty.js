import configuration from '../../demo/difficulty.json' with { type: 'json' };

export const difficultyLevels = Object.entries(configuration).map(([id, { label, description }]) => ({ id, label, description }));
export const isDifficulty = (value) => typeof value === 'string' && Object.hasOwn(configuration, value);

export function lessonResponses(exercise, difficulty = 'easy') {
  return { ...exercise, ...configuration[difficulty].replies[exercise.id] };
}

export function lessonHints(exercise) {
  return new Set([...(exercise.hints || []), ...Object.values(configuration).flatMap((level) => level.replies[exercise.id]?.hints || [])]);
}
