"use client";
import { useState, useRef } from "react";
import { Bit } from "./Bit";
import { lessons, runLesson } from "./lessons";
import s from "./closing.module.css";

export function Challenge() {
  const [index, setIndex] = useState(0);
  const [value, setValue] = useState("");
  const [hint, setHint] = useState(false);
  const [result, setResult] = useState<ReturnType<typeof runLesson> | null>(
    null,
  );
  const input = useRef<HTMLInputElement>(null);
  const level = lessons[index];
  const last = index === lessons.length - 1;
  const position = result ?? level;
  const solved = result?.solved;
  const slot = (
    <input
      ref={input}
      aria-label={
        level.stride === 2 ? "Number of jumps" : "Squares to move right"
      }
      aria-describedby="bit-task"
      inputMode="numeric"
      autoComplete="off"
      placeholder="?"
      readOnly={solved}
      value={value}
      onChange={(e) => {
        setResult(null);
        setValue(e.target.value);
      }}
      onFocus={(e) => e.target.select()}
    />
  );
  return (
    <section id="play" className={s.play} aria-label="BitCode coding challenge">
      <div className={"container " + s.game}>
        <div className={s.arcade}>
          <div className={s.board}>
            <div className={s.bar}>
              <span>BitCode Arcade</span>
              <span role="img" aria-label={`${index + Number(!!solved)} stars collected`}>
                {lessons.map((l, i) => (
                  <span
                    aria-hidden="true"
                    key={l.title}
                    className={i < index + Number(!!solved) ? s.gold : ""}
                  >
                    ★
                  </span>
                ))}
              </span>
            </div>
            <div
              className={s.grid}
              role="img"
              aria-label={`Bit starts at column ${level.x + 1}, row ${level.y + 1}. Star at column ${level.goal + 1}, row ${level.row + 1}. Count rows from the top.`}
            >
              {Array.from({ length: 28 }, (_, i) => (
                <i key={i} />
              ))}
              {!solved && (
                <svg
                  className={s.star}
                  style={{
                    left: (level.goal * 100) / 7 + "%",
                    top: level.row * 25 + "%",
                  }}
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <path d="M10 2h4v4h2v2h6v4h-2v2h-2v4h2v4h-4v-2h-2v-2h-4v2H8v2H4v-4h2v-4H4v-2H2V8h6V6h2z" />
                </svg>
              )}
              <div
                className={s.bot}
                style={{
                  left: (position.x * 100) / 7 + "%",
                  top: position.y * 25 + "%",
                  transitionDelay:
                    result && level.y !== level.row ? "160ms, 0ms" : "0ms",
                  color: solved ? "#ffcf57" : undefined,
                }}
              >
                <Bit />
              </div>
            </div>
          </div>
          <div className={s.caption}>
            {solved ? (
              last ? "All three stars collected!" : "Star collected!"
            ) : (
              <button
                type="button"
                className="button button--primary"
                onClick={() => {
                  input.current?.focus({ preventScroll: true });
                  input.current?.scrollIntoView({ block: "center" });
                }}
              >
                <Bit /> Try the demo
              </button>
            )}
          </div>
        </div>
        <div className={s.task}>
          <div className={s.label}>Challenge 0{index + 1} / 03</div>
          <h2>
            {index === 0 ? (
              <>
                Meet <em>Bit.</em>
              </>
            ) : (
              level.title
            )}
          </h2>
          <p id="bit-task" aria-live="polite">
            {level.prompt}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (solved) {
                setIndex(last ? 0 : index + 1);
                setResult(null);
                setValue("");
                setHint(false);
                if (window.matchMedia("(pointer: fine)").matches) {
                  requestAnimationFrame(() => input.current?.focus());
                }
              } else {
                setResult(runLesson(level, value));
                if (document.activeElement === input.current) {
                  input.current?.select();
                }
              }
            }}
          >
            <code className={s.editor}>
              {level.y !== level.row && (
                <>
                  up(<b>2</b>)<br />
                </>
              )}
              {level.stride === 2 ? (
                <>
                  <b>for</b> i <b>in</b> range({slot}):
                  <br />
                  {"    "}right(<b>2</b>)
                </>
              ) : (
                <>right({slot})</>
              )}
            </code>
            <div className={s.controls}>
              <button className={s.action} type="submit">
                {solved ? (
                  last ? (
                    "Play again ↻"
                  ) : (
                    "Next challenge →"
                  )
                ) : (
                  <>
                    <span aria-hidden="true">▶</span> Run code
                  </>
                )}
              </button>
              {!solved && (
                <button
                  type="button"
                  aria-expanded={hint}
                  onClick={() => setHint(!hint)}
                >
                  {hint ? "Hide hint" : "Show hint"}
                </button>
              )}
            </div>
          </form>
          <div role="status" className={s.feedback}>
            {result && (
              <p>
                <strong>{solved ? "Got it! " : ""}</strong>
                {result.message}
              </p>
            )}
            {hint && !solved && <p>{level.hint}</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
