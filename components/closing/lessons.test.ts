import { describe, it, expect } from "vitest";
import { lessons, runLesson } from "./lessons";
describe("BitCode Arcade", () => {
  it.each(lessons)("lands only on the exact target in $title", (lesson) => {
    for (let n = 0; n <= 9; n++) {
      const result = runLesson(lesson, String(n));
      expect(result.solved).toBe(n === [4, 2, 3][lessons.indexOf(lesson)]);
      expect(result.x).toBeLessThanOrEqual(6);
      expect(result.y).toBe(lesson.row);
    }
  });
  it.each(["", " 4", "4.0", "04", "2+2", "-1", "alert(1)"])(
    "rejects %s without moving",
    (value) => {
      expect(runLesson(lessons[0], value)).toMatchObject({
        solved: false,
        x: 1,
        y: 2,
      });
    },
  );
});
