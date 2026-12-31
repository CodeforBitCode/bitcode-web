"use client";

import { useEffect, useRef, type ReactNode } from "react";

let observer: IntersectionObserver | undefined;

function observe(element: HTMLDivElement) {
  observer ??= new IntersectionObserver((entries, shared) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      shared.unobserve(entry.target);
      entry.target.classList.add("is-visible");
    }
  }, { threshold: 0.12 });
  observer.observe(element);
  return () => observer?.unobserve(element);
}

export function Reveal({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (ref.current) return observe(ref.current);
  }, []);

  return (
    <div
      ref={ref}
      className={`reveal ${className}`.trim()}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}
