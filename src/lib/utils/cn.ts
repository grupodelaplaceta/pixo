// Tiny className combiner (avoids a dependency on clsx).
export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}
