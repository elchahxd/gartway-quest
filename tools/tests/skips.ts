/**
 * Gründe der Tests, die sich selbst auslassen, für `docs/tests.md`. Der Grund ist
 * das letzte Zeichenkettenliteral im Aufruf von `test.skip`, auch als Vorlage:
 * Ausdrücke darin stehen in Codeschrift.
 */
export function skipReason(args: string): string | undefined {
  const last = [...args.matchAll(/'([^']+)'|`([^`]+)`/g)].at(-1);
  if (!last) return undefined;
  return last[1] ?? last[2]!.replace(/\$\{\s*([^}]+?)\s*\}/g, '`$1`');
}

/** Gründe aller Aufrufe von `test.skip` in einer Spec */
export function skipReasons(source: string): string[] {
  return [...source.matchAll(/test\.skip\(([\s\S]*?)\);\n/g)].flatMap((match) => {
    const reason = skipReason(match[1]!);
    return reason ? [reason] : [];
  });
}
