import { Link } from "@tanstack/react-router";

export function CodetaBrand({
  light = false,
  detail = "Association operations",
}: {
  light?: boolean;
  detail?: string;
}) {
  return (
    <Link
      to="/"
      className={`codeta-brand ${light ? "codeta-brand-light" : ""}`}
      aria-label="CODETA home"
    >
      <img src="/brand/codeta-emblem.png" alt="" width="56" height="35" />
      <span>
        <strong>
          CODETA<span className="brand-period">.</span>
        </strong>
        <small>{detail}</small>
      </span>
    </Link>
  );
}
