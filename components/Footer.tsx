import Link from "next/link";
import { footerItems, siteConfig } from "@/data/site";
import { ArrowIcon, MailIcon, PhoneIcon } from "./Icons";
import { Logo } from "./Logo";
import s from "./Footer.module.css";

export function Footer() {
  return (
    <footer className={`site-footer ${s.footer}`}>
      <div className={`container ${s.inner}`}>
        <Logo className={s.brand} />
        <nav aria-label="Footer navigation">
          {footerItems.map(({ href, label }) => (
            <Link key={href} href={href} prefetch={false}>
              {label}
            </Link>
          ))}
        </nav>
        <a className={s.top} href="#main-content">
          Back to top <ArrowIcon />
        </a>
        <div className={s.base}>
          <small>
            © {new Date().getFullYear()} {siteConfig.businessName}
          </small>
          <address>
            <a href={`mailto:${siteConfig.email}`}>
              <MailIcon /> {siteConfig.email}
            </a>
            <a href={`tel:+${siteConfig.phoneRaw}`}>
              <PhoneIcon /> {siteConfig.phoneDisplay}
            </a>
          </address>
        </div>
      </div>
    </footer>
  );
}
