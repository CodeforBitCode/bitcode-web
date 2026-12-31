"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import {
  ArrowIcon,
  BriefcaseIcon,
  CheckIcon,
  CodeIcon,
  MailIcon,
  RocketIcon,
  SchoolIcon,
  SparkIcon,
} from "./Icons";
import { learningPaths, siteConfig } from "@/data/site";

const pathIcons = [
  RocketIcon,
  SchoolIcon,
  CodeIcon,
  LogicIcon,
  BriefcaseIcon,
  SparkIcon,
];

function LogicIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
    >
      <circle cx="5" cy="5" r="2.5" />
      <circle cx="19" cy="5" r="2.5" />
      <circle cx="5" cy="19" r="2.5" />
      <path d="M5 8v8m14-8c0 7-14 1-14 8" />
    </svg>
  );
}

export function LearningPathAccordion({
  variant = "list",
}: {
  variant?: "list" | "preview" | "grid";
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  useEffect(() => {
    // WebKit can resolve a fragment before the course cards have mounted.
    if (!window.matchMedia("(max-width: 1050px)").matches) return;
    const target = document.getElementById(window.location.hash.slice(1));
    if (target?.classList.contains("learning-path")) {
      target.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }, []);

  const baseId = useId().replace(/:/g, "");

  return (
    <div className={`learning-paths learning-paths--${variant}`}>
      {learningPaths.map((path, index) => {
        const Icon = pathIcons[index] ?? CodeIcon;
        const isOpen = openIndex === index;
        const pathId = path.title
          .toLowerCase()
          .replace(/&/g, "and")
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");
        const triggerId = `${baseId}-path-${index}`;
        const panelId = `${triggerId}-panel`;
        const message = `Hi BitCode, I'm interested in the ${path.title} learning path. Please share the details.`;
        const subject = encodeURIComponent(`BitCode enquiry: ${path.title}`);
        const body = encodeURIComponent(message);

        return (
          <article
            id={pathId}
            className={`learning-path ${isOpen ? "is-open" : ""}`}
            key={path.title}
          >
            <h3>
              <button
                type="button"
                id={triggerId}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenIndex(isOpen ? null : index)}
              >
                <span className="learning-path__icon">
                  <Icon />
                </span>
                <span className="learning-path__heading">
                  <strong>{path.title}</strong>
                  <small>{path.subtitle}</small>
                </span>
                <span className="learning-path__indicator" aria-hidden="true">
                  <i />
                  <i />
                </span>
              </button>
            </h3>
            <div
              id={panelId}
              className="learning-path__panel"
              role="region"
              aria-labelledby={triggerId}
              aria-hidden={!isOpen}
              inert={!isOpen}
            >
              <div className="learning-path__panel-inner">
                <ul>
                  {path.points.map((point) => (
                    <li key={point}>
                      <CheckIcon /> {point}
                    </li>
                  ))}
                </ul>
                <div className="learning-path__actions">
                  <Link
                    className="button button--primary"
                    href={`/contact?course=${encodeURIComponent(path.title)}`}
                    prefetch={false}
                    tabIndex={isOpen ? 0 : -1}
                  >
                    Discuss this path <ArrowIcon />
                  </Link>
                  <a
                    className="learning-path__email"
                    href={`mailto:${siteConfig.email}?subject=${subject}&body=${body}`}
                    tabIndex={isOpen ? 0 : -1}
                  >
                    <MailIcon /> Email BitCode
                  </a>
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
