// Mirrors ResourceRegistryService.ContainsIgnoringTypography in the backend
// (CompareOptions.IgnoreCase | CompareOptions.IgnoreSymbols): case, whitespace, punctuation,
// symbols and invisible formatting characters (e.g. soft hyphen) are ignored, so typographic
// variations in resource titles (double spaces, en dashes, curly quotes) don't prevent a match.
// Keep the two in sync.
const normalizeForSearch = (value: string) =>
  value
    .normalize("NFC")
    .replace(/[\s\p{P}\p{S}\p{Cf}]/gu, "")
    .toLocaleLowerCase("nb");

export const matchesSearch = (value: string | null | undefined, query: string) =>
  !!value && normalizeForSearch(value).includes(normalizeForSearch(query));
