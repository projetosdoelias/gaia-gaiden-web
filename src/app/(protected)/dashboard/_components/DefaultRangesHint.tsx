import Link from "next/link";

/** Subtle note shown when a metric's range comes from the system defaults. */
export function DefaultRangesHint() {
  return (
    <p className="mt-0.5 text-[11px] text-gaia-darkText/50">
      Using default ranges.{" "}
      <Link
        href="/habitat"
        className="underline underline-offset-2 hover:text-gaia-greenDeep focus:outline-none focus-visible:ring-2 focus-visible:ring-gaia-greenMint rounded"
      >
        Choose a profile
      </Link>
    </p>
  );
}
