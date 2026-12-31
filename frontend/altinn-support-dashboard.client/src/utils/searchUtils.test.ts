import { describe, it, expect } from "vitest";
import { matchesSearch } from "./searchUtils";

// Same cases as ResourceRegistryServiceTest in the backend, taken from real resource titles.
describe("matchesSearch", () => {
  it.each([
    ["Brev fra Statens vegvesen sikkerhetsnivå  3", "sikkerhetsnivå 3"], // double space
    ["Søknad om leie av luftfartøy – DRY lease", "luftfartøy - DRY"], // en dash
    ["Licence — decision notification", "licence - decision"], // em dash
    ["Agreement on a four‑year wage subsidy for youth", "four-year"], // non-breaking hyphen
    ["Independent Examiner’s Report", "examiner's report"], // right single quotation mark
    ["personer med ledelsesansvar («primærinnsidere»)", '("primærinnsidere")'], // angle quotes
    ["Serveringsløyve, salgs­løyve og skjenkeløyve", "salgsløyve"], // soft hyphen
    ["Skjema for bestilling av journalinnsyn for NAV", "journalinnsyn for NAV"], // narrow no-break space
    ["areálageavahankárttaid ođasmahttin", "rttaid o"], // no-break space
    ["Årsregnskap", "årsregnskap"], // decomposed å
    ["Skattemelding", "  SKATTE  "], // case and surrounding whitespace in query
  ])("matches %j when searching for %j", (value, query) => {
    expect(matchesSearch(value, query)).toBe(true);
  });

  it.each([
    ["Årsregnskap", "arsregnskap"], // å must not match a
    ["Søknad", "Soknad"], // ø must not match o
    ["Skattemelding", "ingen treff"],
  ])("does not match %j when searching for %j", (value, query) => {
    expect(matchesSearch(value, query)).toBe(false);
  });

  it("does not match an undefined value", () => {
    expect(matchesSearch(undefined, "skatt")).toBe(false);
  });
});
