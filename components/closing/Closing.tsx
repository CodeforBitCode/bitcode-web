import Link from "next/link";
import { ArrowIcon } from "../Icons";
import { Bit } from "./Bit";
import s from "./closing.module.css";

export function Closing() {
  return (
    <section className={s.invite}>
      <div className="container">
        <h2>
          What would you
          <br /> like to <em>build?</em>
        </h2>
        <p>
          Share your experience and what you want to build. We’ll recommend a
          course.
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
  );
}
