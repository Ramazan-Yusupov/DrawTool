import { describe, expect, it } from "vitest";
import { normalizeExternalUrl } from "./normalizeExternalUrl";

describe("normalizeExternalUrl", () => {
  it("adds HTTPS to a hostname", () => {
    expect(normalizeExternalUrl("example.com/path")).toBe("https://example.com/path");
  });

  it.each(["javascript:alert(1)", "data:text/html,test", "file:///secret"])(
    "rejects unsafe URL %s",
    (value) => {
      expect(normalizeExternalUrl(value)).toBeUndefined();
    },
  );

  it("rejects malformed URLs", () => {
    expect(normalizeExternalUrl("https://")).toBeUndefined();
  });
});
