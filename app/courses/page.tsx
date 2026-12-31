import { CourseData } from "@/components/StructuredData";
import { pageMetadata } from "@/data/metadata";
import { Button } from "@/components/Button";
import { LearningPathAccordion } from "@/components/LearningPathAccordion";
import { ArrowIcon, MessageIcon } from "@/components/Icons";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";

export const metadata = pageMetadata(
  "/courses",
  "Coding Courses for Beginners and Students",
  "Find a practical BitCode learning path for complete beginners, school learners, web development, logic building, college support, or project mentorship.",
);

export default function CoursesPage() {
  return (
    <>
      <CourseData />
      <PageHero eyebrow="Courses" title="Find your coding path.">
        Explore six mentor-led paths, from your first program to a working
        prototype. Open a course to see what you’ll learn.
      </PageHero>
      <section className="section learning-path-page">
        <div className="container">
          <LearningPathAccordion variant="grid" />
          <Reveal>
            <div className="path-help">
              <MessageIcon />
              <div>
                <h2>Need help choosing?</h2>
                <p>Tell us what you’ve tried and what you’d like to build.</p>
              </div>
              <Button href="/contact">
                Ask a mentor <ArrowIcon />
              </Button>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
