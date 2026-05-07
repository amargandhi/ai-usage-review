import { expect, test } from "bun:test";
import { redactText, hasHighRiskSecret, hasPrivatePath } from "../src/privacy/redact";

test("redacts secrets and private paths", () => {
  const result = redactText("OPENAI_API_KEY=sk-123456789012345678901234 in /Users/alice/dev/app and alice@example.com", "/Users/alice/dev/app");
  expect(result.text).toContain("[REDACTED_SECRET]");
  expect(result.text).toContain("[PROJECT_PATH]");
  expect(result.text).toContain("[REDACTED_CONTACT]");
  expect(hasHighRiskSecret(result.text)).toBe(false);
  expect(hasPrivatePath(result.text)).toBe(false);
});
