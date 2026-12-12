import { useMemo } from 'react'
import { CHAPTERS } from '../../data/chapters'
import { EXAMS, MAIN_IDS, QUESTION_BY_ID, questionsOfChapter } from '../../data/catalog'
import { computeAchievements } from '../progress/achievements'
import { averageMastery, CHAPTER_DONE, coverage, masteryLevel } from '../progress/mastery'
import { pickState, useProgress } from '../progress/store'

export function useOverview() {
  const store = useProgress((s) => s)
  return useMemo(() => {
    const progress = pickState(store)
    const mastery = averageMastery(MAIN_IDS, progress.stats)
    const chapters = CHAPTERS.map((c) => {
      const ids = questionsOfChapter(c.id)
      const score = averageMastery(ids, progress.stats)
      const cov = coverage(ids, progress.stats)
      return { chapter: c, ids, score, coverage: cov, done: ids.length > 0 && score >= CHAPTER_DONE }
    })
    const weakChapters = chapters
      .filter((c) => c.coverage.seen > 0)
      .sort((a, b) => a.score - b.score)
      .slice(0, 2)
    const weakQuestions = Object.entries(progress.stats)
      .map(([id, s]) => ({ id, misses: s.attempts - s.correct, stat: s }))
      .filter((x) => x.misses >= 2 && QUESTION_BY_ID.has(x.id))
      .sort((a, b) => b.misses - a.misses)
      .slice(0, 3)
    const achievements = computeAchievements({ progress, mainIds: MAIN_IDS, exams: EXAMS })
    return {
      progress,
      mastery,
      level: masteryLevel(mastery),
      chapters,
      doneChapters: chapters.filter((c) => c.done).map((c) => c.chapter.id),
      weakChapters,
      weakQuestions,
      achievements,
      coverage: coverage(MAIN_IDS, progress.stats),
    }
  }, [store])
}
