import { pageMetadata } from "@/data/metadata";
import { CTASection } from "@/components/CTASection";
import { CheckIcon } from "@/components/Icons";
import { MethodLoop } from "@/components/MethodLoop";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/SectionHeading";
import { teachingSteps } from "@/data/site";

export const metadata = pageMetadata(
  "/teaching-method",
  "How We Teach Coding",
  "See how BitCode turns explanations into active coding, independent attempts, useful debugging, review, and steady progress.",
);

export default function TeachingMethodPage() {
  const classBenefits = [
    [
      "Clear before complex",
      "New ideas are broken into useful steps before more syntax is added.",
    ],
    [
      "Practice during the session",
      "Learners apply the concept while the explanation is still fresh.",
    ],
    [
      "Review and level up",
      "The learner explains the result, improves the approach, and leaves with a useful next step.",
    ],
  ];

  return (
    <>
      <PageHero eyebrow="How learning works" title="Learn by writing code.">
        Follow a mentor through an example. Then try a variation yourself, trace
        mistakes and explain how you found the answer.
      </PageHero>
      <section className="section method-page method-page--preferred">
        <div className="method-tech-chips" aria-hidden="true">
          <span>{"{ }"}</span>
          <span>{"< >"}</span>
          <span>{"//"}</span>
          <span>++</span>
        </div>
        <div className="container">
          <Reveal>
            <SectionHeading
              eyebrow="Inside a BitCode session"
              title="How a session works."
            />
          </Reveal>
          <MethodLoop
            steps={teachingSteps.slice(0, 4)}
            className="method-loop--method-page"
          />
          <Reveal>
            <div className="class-meaning">
              <div className="class-meaning__intro">
                <span className="eyebrow eyebrow--light">Mentor feedback</span>
                <h2>What makes practice count?</h2>
                <p>
                  The mentor guides the pace, but the learner owns the attempt.
                </p>
              </div>
              <div className="class-meaning__points">
                {classBenefits.map(([title, text]) => (
                  <article key={title}>
                    <CheckIcon />
                    <div>
                      <h3>{title}</h3>
                      <p>{text}</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </Reveal>
        </div>
      </section>
      <CTASection
        title="Plan your first session."
        text="Tell us what you already know and where you get stuck."
      />
    </>
  );
}
