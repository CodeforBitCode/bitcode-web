import { pageMetadata } from "@/data/metadata";
import { CTASection } from "@/components/CTASection";
import { CheckIcon, CodeIcon } from "@/components/Icons";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { sampleGuidedProjects } from "@/data/bitcode";

export const metadata = pageMetadata(
  "/projects",
  "Guided Coding Projects for Students",
  "Explore realistic guided project formats across web development, JavaScript, Python, logic, and college project work.",
);

const featuredProjects = sampleGuidedProjects.slice(0, 6);
const projectVisualClasses = [
  "sample-project__visual sample-project__visual--1",
  "sample-project__visual sample-project__visual--2",
  "sample-project__visual sample-project__visual--3",
] as const;

export default function ProjectsPage() {
  return (
    <>
      <PageHero eyebrow="Guided project lab" title="What students can build.">
        Explore sample projects, the skills each one teaches and the decisions a
        student makes along the way.
      </PageHero>
      <section className="section projects-compact">
        <div className="container">
          <Reveal>
            <div className="project-principles project-principles--new">
              <article>
                <span className="project-principles__icon">
                  <CodeIcon />
                </span>
                <div>
                  <span>Build at the right level</span>
                  <h2>Start with one feature.</h2>
                  <p>
                    A first quiz might check one answer. The next version can
                    keep score across several questions.
                  </p>
                </div>
              </article>
              <article className="project-principles__honesty">
                <span className="project-principles__icon">{"//"}</span>
                <div>
                  <span>Finish with understanding</span>
                  <h2>Show how it works.</h2>
                  <p>
                    Students test edge cases and explain why their code behaves
                    the way it does.
                  </p>
                </div>
              </article>
            </div>
          </Reveal>
          <div className="sample-project-grid">
            {featuredProjects.map((project, index) => (
              <Reveal key={project.title} delay={(index % 3) * 65}>
                <article className="sample-project">
                  <div
                    className={
                      projectVisualClasses[index % projectVisualClasses.length]
                    }
                  >
                    <div className="sample-project__bar">
                      <span>
                        <i />
                        <i />
                        <i />
                      </span>
                      <code>build_0{index + 1}</code>
                    </div>
                    <strong>
                      {index === 0
                        ? "<portfolio />"
                        : index === 1
                          ? "question.next()"
                          : index === 2
                            ? "7 × 8 = 56"
                            : index === 3
                              ? "design → code"
                              : index === 4
                                ? "score++;"
                                : "demo.ready()"}
                    </strong>
                  </div>
                  <div className="sample-project__copy">
                    <div>
                      <span>{project.difficulty}</span>
                      <code>Sample build</code>
                    </div>
                    <h2>{project.title}</h2>
                    <p>{project.learningOutcome}</p>
                    <ul>
                      {project.skillsUsed.map((skill) => (
                        <li key={skill}>
                          <CheckIcon /> {skill}
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
      <CTASection
        title="Have an idea worth building?"
        text="Share an idea or a work in progress. We’ll help you plan the first version."
      />
    </>
  );
}
