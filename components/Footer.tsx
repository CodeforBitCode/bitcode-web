import Link from "next/link";
import { Logo } from "./Logo";
import { footerItems, siteConfig } from "@/data/site";
import s from "./closing/closing.module.css";

export function Footer() {
  return (
    <footer className={"site-footer " + s.footer}>
      <div className="container">
        <div className={s.links}>
          <div>
            <Logo />
            <div>Understand. Practise. Build.</div>
          </div>
          <nav aria-label="Footer navigation">
            {footerItems.map((item) => (
              <Link key={item.href} href={item.href} prefetch={false}>
                {item.label}
              </Link>
            ))}
          </nav>
          <address>
            <a href={`mailto:${siteConfig.email}`}>{siteConfig.email}</a>
            <a href={`tel:+${siteConfig.phoneRaw}`}>
              {siteConfig.phoneDisplay}
            </a>
          </address>
        </div>
        <div className={s.base}>
          <span>
            © {new Date().getFullYear()} {siteConfig.businessName}
          </span>
          <a href="#main-content">Back to top ↑</a>
        </div>
      </div>
    </footer>
  );
}
