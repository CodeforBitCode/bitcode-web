import { pageMetadata } from "@/data/metadata";
import { ContactForm } from "@/components/ContactForm";
import { MailIcon, MessageIcon } from "@/components/Icons";
import { PageHero } from "@/components/PageHero";
import { siteConfig, whatsappUrl } from "@/data/site";

export const metadata = pageMetadata(
  "/contact",
  "Contact BitCode for Coding Course Guidance",
  "Tell BitCode about the learner’s starting point, current experience, and goal to receive practical coding path guidance.",
);

export default function ContactPage() {
  return (
    <>
      <PageHero eyebrow="Course guidance" title="Talk to a mentor.">
        Share your experience, current class or year, and what you’d like to
        build. We’ll help you choose a course.
      </PageHero>
      <section className="section contact-section">
        <div className="container contact-grid">
          <aside className="contact-aside">
            <div>
              <h2>Have a quick question?</h2>
              <p>Reach the team directly by email or WhatsApp.</p>
            </div>
            <a
              className="contact-option contact-option--primary"
              href={`mailto:${siteConfig.email}`}
            >
              <span>
                <MailIcon />
              </span>
              <div>
                <small>Detailed enquiries</small>
                <strong>{siteConfig.email}</strong>
                <p>Best when you want to share full context</p>
              </div>
            </a>
            <a
              className="contact-option"
              href={whatsappUrl()}
              target="_blank"
              rel="noreferrer"
            >
              <span>
                <MessageIcon />
              </span>
              <div>
                <small>Direct message</small>
                <strong>Message BitCode</strong>
                <p>A convenient option for a short first question</p>
              </div>
            </a>
            <div className="response-note">
              <strong>What happens next?</strong>
              <p>
                We review your enquiry and suggest a course and a first project
                that fit your goals.
              </p>
            </div>
          </aside>
          <ContactForm />
        </div>
      </section>
    </>
  );
}
