import { ArrowIcon, MailIcon } from "./Icons";
import { Button } from "./Button";
import { siteConfig } from "@/data/site";

export function CTASection({
  title = "What would you like to learn?",
  text = "Tell us your current level and what you’d like to build. A mentor will help you choose a course.",
}: {
  title?: string;
  text?: string;
}) {
  return (
    <section className="section cta-section">
      <div className="container">
        <div className="cta-panel">
          <div>
            <h2>{title}</h2>
            <p>{text}</p>
          </div>
          <div className="cta-actions">
            <Button href="/contact" variant="secondary">
              Ask a mentor <ArrowIcon />
            </Button>
            <Button href={`mailto:${siteConfig.email}`} variant="ghost">
              <MailIcon /> Email BitCode
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
