import { pageMetadata } from "@/data/metadata";
import { CTASection } from "@/components/CTASection";
import { CheckIcon, CodeIcon, SparkIcon } from "@/components/Icons";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";

export const metadata = pageMetadata(
  "/testimonials",
  "How to Recognise Coding Progress",
  "See the practical signs of coding progress BitCode works toward: clear explanation, problem breakdown, reasoned debugging, and presentable projects.",
);

const progressSignals = [
  {
    icon: <SparkIcon />,
    title: "Explain without reading",
    text: "The learner can describe the idea in their own words and connect it to the code.",
  },
  {
    icon: <CodeIcon />,
    title: "Break down a problem",
    text: "They can turn a larger task into smaller steps and make a sensible first attempt.",
  },
  {
    icon: <CheckIcon />,
    title: "Debug with a reason",
    text: "They trace what happened, identify the faulty assumption, and improve the solution.",
  },
  {
    icon: <SparkIcon />,
    title: "Build and present",
    text: "They can demonstrate the output, explain key choices, and identify what they would improve.",
  },
];

export default function TestimonialsPage() {
  return (
    <>
      <PageHero
        eyebrow="Learning outcomes"
        title="How to spot progress in code."
      >
        Ask a learner to walk you through a project. Listen for how they made
        decisions, tested ideas and fixed mistakes.
      </PageHero>
      <section className="section outcomes-page">
        <div className="container">
          <div className="outcome-card-grid">
            {progressSignals.map((signal, index) => (
              <Reveal key={signal.title} delay={index * 60}>
                <article>
                  <span>{signal.icon}</span>
                  <code>0{index + 1}</code>
                  <h2>{signal.title}</h2>
                  <p>{signal.text}</p>
                </article>
              </Reveal>
            ))}
          </div>
          <Reveal>
            <div className="feedback-note">
              <span className="eyebrow">Try it with a quiz app</span>
              <h2>Can they explain a wrong score?</h2>
              <p>
                Ask what happens if someone clicks the same answer twice. A
                learner can show where the score changes, reproduce the bug, and
                test a fix that counts each question only once.
              </p>
            </div>
          </Reveal>
        </div>
      </section>
      <CTASection title="Find a project for your level." />
    </>
  );
}
