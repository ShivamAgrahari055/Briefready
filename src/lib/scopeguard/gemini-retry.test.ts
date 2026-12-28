import { describe, it, expect, vi } from "vitest";
import { withGeminiRetry } from "@/lib/scopeguard/gemini-retry";

describe("withGeminiRetry", () => {
  it("retries transient 429 errors and succeeds on subsequent attempt", async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce({ status: 429, message: "Rate limit exceeded" })
      .mockResolvedValueOnce("ok");

    const result = await withGeminiRetry(fn, { maxRetries: 2, baseDelayMs: 5 });
    expect(result).toBe("ok");
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("does not retry non-transient 400 errors", async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce({ status: 400, message: "Bad request" });

    await expect(
      withGeminiRetry(fn, { maxRetries: 2, baseDelayMs: 5 })
    ).rejects.toEqual({ status: 400, message: "Bad request" });
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
