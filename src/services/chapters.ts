// Chapter navigation for the player: where "previous" and "next" chapter go.

export type Chapter = { time: number; title: string };

/** Within this many seconds of a chapter's start, "previous" goes to the chapter before it. */
const RESTART_WINDOW = 3;

/** The chapter start that "previous chapter" jumps to, or null before the first chapter. */
export function previousChapterTime(chapters: Chapter[], current: number): number | null {
  let index = -1;
  chapters.forEach((chapter, i) => {
    if (chapter.time <= current) index = i;
  });
  if (index < 0) return null;
  const restart = current - chapters[index].time > RESTART_WINDOW || index === 0;
  return restart ? chapters[index].time : chapters[index - 1].time;
}

/** The chapter start that "next chapter" jumps to, or null after the last chapter. */
export function nextChapterTime(chapters: Chapter[], current: number): number | null {
  // A small margin stops a jump from landing a hair before the chapter and picking it again.
  const next = chapters.find((chapter) => chapter.time > current + 0.1);
  return next ? next.time : null;
}
