import Link from "next/link";
import { ArrowIcon } from "../Icons";
import { Challenge } from "./Challenge";
import { Bit } from "./Bit";
import s from "./closing.module.css";

export function Closing() {
  return (
    <>
      <Challenge />
      <section className={s.invite}>
        <div className="container">
          <h2>
            What would you
            <br /> like to <em>build?</em>
          </h2>
          <p>
            Tell us your age or grade, what you’ve tried and what you’d love to
            make. We’ll suggest a course to start with.
          </p>
          <Link className={s.action} href="/contact" prefetch={false}>
            Help me choose <ArrowIcon />
          </Link>
          <div className={s.stairs} aria-hidden="true">
            <Bit />
            <svg viewBox="0 0 6 3" fill="currentColor">
              <path d="M0 3V2.5H1V2H2V1.5H3V1H4V.5H5V0H6V3Z" />
            </svg>
          </div>
        </div>
      </section>
    </>
  );
}
