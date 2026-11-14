import { describe, expect, it } from "vitest";
import { keywordQuery } from "@/lib/ai/image-query";
import { coverScore, creditLine, licenseLabel } from "./openverse";

describe("licenseLabel", () => {
  it("names licences the way credits do", () => {
    expect(licenseLabel("by-sa", "2.0")).toBe("CC BY-SA 2.0");
    expect(licenseLabel("cc0", "1.0")).toBe("CC0");
    expect(licenseLabel("pdm", null)).toBe("Public domain");
  });
});

describe("coverScore", () => {
  it("prefers large, wide images", () => {
    const wide = coverScore({ width: 1600, height: 900, creditOptional: false });
    const tall = coverScore({ width: 600, height: 900, creditOptional: false });
    expect(wide > tall).toBe(true);
  });
});

describe("creditLine", () => {
  it("credits title, creator and licence", () => {
    expect(
      creditLine({
        title: "Airport",
        creator: "Jane",
        licenseLabel: "CC BY 2.0",
        source: "flickr",
      }),
    ).toBe("Photo: “Airport” by Jane, CC BY 2.0");
    expect(
      creditLine({ title: "Untitled", creator: null, licenseLabel: "CC0", source: "wordpress" }),
    ).toBe("Photo: Image via wordpress, CC0");
  });
});

describe("keywordQuery", () => {
  it("keeps the meaningful words of a headline", () => {
    expect(keywordQuery("US to resume flights after air traffic network failure")).toBe(
      "resume flights air",
    );
  });
});
