export const lessons = [
  {
    title: "One small step",
    prompt:
      "Move Bit right to land on the star. How many squares should Bit travel?",
    x: 1,
    y: 2,
    goal: 5,
    row: 2,
    stride: 1,
    hint: "Count from the square just after Bit. Include the square with the star.",
    why: "The number inside the parentheses tells right() how many squares to move.",
  },
  {
    title: "Around the corner",
    prompt:
      "Bit goes up two squares first. Set the distance for the turn to the right.",
    x: 2,
    y: 3,
    goal: 4,
    row: 1,
    stride: 1,
    hint: "Look straight up from Bit to the star’s row. Count right from there.",
    why: "Instructions run in order. Bit moved up 2 squares, then right 2.",
  },
  {
    title: "On repeat",
    prompt:
      "Each jump moves Bit two squares right. How many times should the loop run?",
    x: 0,
    y: 1,
    goal: 6,
    row: 1,
    stride: 2,
    hint: "Count in twos until you reach six. Each pair is one jump.",
    why: "The loop runs 3 times. Three jumps of 2 squares cover all 6.",
  },
];

export function runLesson(level: (typeof lessons)[number], value: string) {
  if (!/^[0-9]$/.test(value))
    return {
      message: "Enter one digit from 0 to 9.",
      solved: false,
      x: level.x,
      y: level.y,
    };
  const end = level.x + Number(value) * level.stride;
  const diff = level.goal - end;
  const gap = Math.abs(diff);
  return {
    solved: !diff,
    x: Math.min(end, 6),
    y: level.row,
    message:
      diff === 0
        ? level.why
        : end > 6
          ? "That would take Bit off the board. Try a smaller number."
          : `Bit would land ${gap} square${gap === 1 ? "" : "s"} ${diff > 0 ? "short of" : "past"} the star. Try ${diff > 0 ? "more" : "fewer"} ${level.stride === 2 ? "jumps" : "steps"}.`,
  };
}
