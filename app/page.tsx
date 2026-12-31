import { pageMetadata } from "@/data/metadata";
import Link from "next/link";
import { Button } from "@/components/Button";
import { Closing } from "@/components/closing/Closing";
import { HeroCircuitBackdrop } from "@/components/HeroCircuitBackdrop";
import {
  ArrowIcon,
  BriefcaseIcon,
  CheckIcon,
  RocketIcon,
  SchoolIcon,
} from "@/components/Icons";
import { LearningShowcase } from "@/components/LearningShowcase";
import { Challenge } from "@/components/closing/Challenge";
import { Bit } from "@/components/closing/Bit";
import { ProjectPreview } from "@/components/ProjectPreview";
import { PuzzleMark } from "@/components/PuzzleMark";
import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/SectionHeading";
import { bitcodeLearningPaths, sampleGuidedProjects } from "@/data/bitcode";

export const metadata = pageMetadata(
  "/",
  "Coding Classes for Beginners and Students",
  "Learn coding with a mentor at BitCode Technologies. Explore beginner lessons, logic exercises, web development and guided projects for school and college students.",
);

const audiences = [
  {
    icon: <RocketIcon />,
    title: "Beginners",
    text: "Write your first program.",
    href: "/courses#coding-for-absolute-beginners",
  },
  {
    icon: <SchoolIcon />,
    title: "School students",
    text: "Learn through workshops.",
    href: "/courses#coding-programs-for-schools",
  },
  {
    icon: <BriefcaseIcon />,
    title: "College students",
    text: "Get help with labs and projects.",
    href: "/courses#college-coding-support",
  },
];

const pathSelections = [
  bitcodeLearningPaths[0],
  bitcodeLearningPaths[2],
  bitcodeLearningPaths[5],
];
const projectSelections = [
  sampleGuidedProjects[0],
  sampleGuidedProjects[1],
  sampleGuidedProjects[6],
];

export default function Home() {
  return (
    <>
      <section className="signal-hero">
        <div className="signal-hero__grid" aria-hidden="true" />
        <HeroCircuitBackdrop />
        <div className="container signal-hero__layout">
          <div className="signal-brand">
            <PuzzleMark className="signal-brand__mark" />
            <strong>BITCODE</strong>
          </div>

          <div className="signal-content">
            <h1>
              Understand. <span>Practise.</span> <em>Build.</em>
            </h1>
            <p className="signal-content__subtitle">
              Mentor-led coding for students. Build websites, games and apps you
              can explain.
            </p>
            <div className="signal-actions">
              <a href="#play" className="button button--primary">
                <Bit /> Try the demo
              </a>
              <Button href="/courses" variant="secondary">
                View courses <ArrowIcon />
              </Button>
            </div>
            <nav
              className="signal-audience"
              aria-label="Choose a learning path"
            >
              {audiences.map((audience) => (
                <Link
                  className="signal-audience__card"
                  href={audience.href}
                  prefetch={false}
                  key={audience.title}
                >
                  <span className="signal-audience__icon">{audience.icon}</span>
                  <span className="signal-audience__copy">
                    <strong>{audience.title}</strong>
                    <small>{audience.text}</small>
                  </span>
                  <ArrowIcon className="signal-audience__arrow" />
                </Link>
              ))}
            </nav>
          </div>
        </div>
      </section>

      <Challenge />

      <section className="section runtime-section">
        <div className="container runtime-layout">
          <Reveal>
            <div className="runtime-copy">
              <span className="eyebrow eyebrow--light">How we teach</span>
              <h2>From a first attempt to working code.</h2>
              <p>
                A mentor walks through one idea. You try it, debug it together
                and use it in a project of your own.
              </p>
              <Button href="/teaching-method" variant="secondary">
                Inside a session <ArrowIcon />
              </Button>
            </div>
          </Reveal>
          <Reveal delay={100}>
            <LearningShowcase />
          </Reveal>
        </div>
      </section>

      <section className="section paths-section">
        <div className="paths-section__grid" aria-hidden="true" />
        <div className="container">
          <Reveal>
            <div className="section-heading-row">
              <SectionHeading
                eyebrow="Learning paths"
                title="Choose a learning path."
              />
              <Link href="/courses" prefetch={false} className="text-link">
                Compare all courses <ArrowIcon />
              </Link>
            </div>
          </Reveal>
          <div className="path-snapshot-grid">
            {pathSelections.map((path, index) => (
              <Reveal key={path.id} delay={index * 70}>
                <article className="path-snapshot">
                  <h3>{path.title}</h3>
                  <p>{path.subtitle}</p>
                  <ul>
                    {path.learns.slice(0, 3).map((item) => (
                      <li key={item}>
                        <CheckIcon /> {item}
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={`/contact?course=${encodeURIComponent(path.title)}`}
                    prefetch={false}
                  >
                    Discuss this path <ArrowIcon />
                  </Link>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section project-lab">
        <div className="container project-lab__layout">
          <Reveal>
            <div className="project-lab__intro">
              <span className="eyebrow eyebrow--light">Guided project lab</span>
              <h2>See what students can build.</h2>
              <p>
                Explore sample projects that put a new concept to work, from
                page layouts to scoring rules.
              </p>
              <Button href="/projects" variant="secondary">
                Explore projects <ArrowIcon />
              </Button>
            </div>
          </Reveal>
          <div className="project-lab__cards">
            {projectSelections.map((project, index) => (
              <Reveal key={project.title} delay={index * 70}>
                <article className="mini-project-card">
                  <div className="mini-project-card__top">
                    <span>{project.difficulty}</span>
                    <code>0{index + 1}</code>
                  </div>
                  <div className="mini-project-card__window" aria-hidden="true">
                    <span>
                      <i />
                      <i />
                      <i />
                    </span>
                    <ProjectPreview index={index} />
                  </div>
                  <h3>{project.title}</h3>
                  <p>{project.finalOutput}</p>
                  <div>
                    {project.skillsUsed.map((skill) => (
                      <span key={skill}>{skill}</span>
                    ))}
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <Closing />
    </>
  );
}
