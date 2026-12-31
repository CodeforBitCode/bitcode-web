"use client";

import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { CheckIcon, CodeIcon, SparkIcon } from "./Icons";

const MotionGraphic = lazy(() =>
  import("./TechMotionGraphic").then(({ TechMotionGraphic }) => ({
    default: TechMotionGraphic,
  })),
);

const slides = [
  {
    step: "01",
    label: "Understand",
    title: "How does a quiz keep score?",
    text: "Start with one question. If the answer is correct, add one point. Otherwise, keep the score as it is.",
    code: ["let score = 0;", "const answer = 4;", "if (answer === 4) score++;"],
    outcome: "One correct answer adds one point",
  },
  {
    step: "02",
    label: "Practise",
    title: "What if the answer is wrong?",
    text: "Change the answer and predict the result before running the code. Trace the condition with your mentor.",
    code: ["let score = 0;", "const answer = 3;", "if (answer === 4) score++;"],
    outcome: "The score stays at zero",
  },
  {
    step: "03",
    label: "Build",
    title: "Show the player their score.",
    text: "Connect the scoring rule to your quiz page. Now the player can see the result after each answer.",
    code: [
      "const label = document",
      '  .querySelector("#score");',
      "label.textContent = score;",
    ],
    outcome: "The page displays the current score",
  },
] as const;

export function LearningShowcase() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reading, setReading] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [loadGraphic, setLoadGraphic] = useState(false);
  const [inView, setInView] = useState(false);
  const [documentVisible, setDocumentVisible] = useState(true);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setReducedMotion(media.matches);
    const updateVisibility = () => setDocumentVisible(!document.hidden);
    const observer = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (entry.isIntersecting) setLoadGraphic(true);
      },
      { rootMargin: "120px", threshold: 0.01 },
    );

    updatePreference();
    updateVisibility();
    if (rootRef.current) observer.observe(rootRef.current);
    media.addEventListener("change", updatePreference);
    document.addEventListener("visibilitychange", updateVisibility);

    return () => {
      observer.disconnect();
      media.removeEventListener("change", updatePreference);
      document.removeEventListener("visibilitychange", updateVisibility);
    };
  }, []);

  useEffect(() => {
    if (paused || reading || reducedMotion || !inView || !documentVisible)
      return;
    const interval = window.setInterval(
      () => setActive((value) => (value + 1) % slides.length),
      7500,
    );
    return () => window.clearInterval(interval);
  }, [paused, reading, reducedMotion, inView, documentVisible]);

  const slide = slides[active];

  return (
    <div ref={rootRef} className="learning-showcase">
      {loadGraphic && (
        <Suspense fallback={null}>
          <MotionGraphic className="learning-showcase__motion" />
        </Suspense>
      )}
      <div className="learning-showcase__toolbar">
        <span>
          <i />
          <i />
          <i />
        </span>
        <code>bitcode / quiz</code>
        <button
          type="button"
          className="learning-showcase__pause"
          onClick={() => setPaused((value) => !value)}
          aria-pressed={paused}
          disabled={reducedMotion}
          aria-label={
            reducedMotion
              ? "Motion off due to reduced-motion preference"
              : undefined
          }
        >
          {reducedMotion ? "Motion off" : paused ? "Play" : "Pause"}
        </button>
      </div>
      <div
        className="learning-showcase__stage"
        onMouseEnter={() => setReading(true)}
        onMouseLeave={() => setReading(false)}
      >
        <div className="learning-showcase__step">{slide.step}</div>
        <span className="learning-showcase__label">
          <SparkIcon /> {slide.label}
        </span>
        <h2>{slide.title}</h2>
        <p>{slide.text}</p>
        <div className="learning-showcase__code">
          <div>
            <CodeIcon />
            <span>quiz.js</span>
          </div>
          <pre>
            {slide.code.map((line, index) => (
              <code key={`${active}-${index}`}>{line}</code>
            ))}
          </pre>
        </div>
        <div className="learning-showcase__outcome">
          <CheckIcon /> {slide.outcome}
        </div>
      </div>
      <div
        className="learning-showcase__nav"
        role="group"
        aria-label="Learning flow"
      >
        {slides.map((item, index) => (
          <button
            key={item.label}
            type="button"
            aria-pressed={active === index}
            className={active === index ? "is-active" : ""}
            onClick={() => {
              setActive(index);
              setPaused(true);
            }}
          >
            <span>{item.step}</span>
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
