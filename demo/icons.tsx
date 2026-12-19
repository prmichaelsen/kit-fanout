import { PATHS } from "./icons-data";

/** An icon from the demo's path table, drawn as an inline SVG. */
export function Icon({ name, size = 22 }: { name: string; size?: number }) {
  const o = name === "overseer";
  return (
    <svg width={size} height={size} viewBox={o ? "0 0 34 34" : "0 0 24 24"} fill="none" stroke="currentColor"
      strokeWidth={o ? 2.8 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: PATHS[name] ?? PATHS.plus }} />
  );
}
