/**
 * `account` on send-email / create-draft must end up as the actual From, or the
 * call must fail without sending. Mail.app silently ignores `set sender` to
 * anything that is not a configured address, so the account is resolved to one
 * exact address first.
 */
import { describe, expect, it } from "vitest";
import { extractAddress, pickSenderAddress, resolveNewSender } from "@/utils/senderAccount.js";
import type { Account } from "@/types.js";

describe("resolveNewSender", () => {
  const env = { APPLE_MAIL_MCP_DEFAULT_ACCOUNT: "Cinema" };
  it("asks for the account of a send the user directs", () => {
    expect(resolveNewSender({}, env)).toEqual({ error: expect.stringContaining("Ask the user") });
  });
  it("sends an automatic message from the default account", () => {
    expect(resolveNewSender({ automatic: true }, env)).toEqual({ account: "Cinema" });
    expect(resolveNewSender({ automatic: true, transport: "smtp" }, env)).toEqual({
      account: "Cinema",
    });
  });
  it("keeps a named account, a threaded message and an unconfigured server as they were", () => {
    expect(resolveNewSender({ account: "Work" }, env)).toEqual({ account: "Work" });
    expect(resolveNewSender({ threaded: true }, env)).toEqual({ account: undefined });
    expect(resolveNewSender({}, {})).toEqual({ account: undefined });
  });
});

const acct = (name: string, enabled: boolean, addresses: string[]): Account => ({
  name,
  enabled,
  addresses,
  email: addresses[0],
});

const accounts: Account[] = [
  acct("mrcoryzhao@gmail", true, ["mrcoryzhao@gmail.com"]),
  acct("coryzhao@icloud", true, ["coryzhao@icloud.com", "Cory@Me.com"]),
  acct("old", false, ["old@example.com"]),
  acct("dup", true, ["a@dup.test"]),
  acct("dup", true, ["b@dup.test"]),
];

describe("pickSenderAddress", () => {
  it("resolves an account NAME to its single address (the case that sent from the wrong account)", () => {
    expect(pickSenderAddress("mrcoryzhao@gmail", accounts)).toEqual({
      address: "mrcoryzhao@gmail.com",
    });
  });

  it("accepts an exact address, any case, bare or as Name <address>", () => {
    expect(pickSenderAddress("MRCORYZHAO@gmail.com", accounts)).toEqual({
      address: "mrcoryzhao@gmail.com",
    });
    expect(pickSenderAddress("Cory <cory@me.com>", accounts)).toEqual({ address: "Cory@Me.com" });
  });

  it("rejects unknown, disabled, ambiguous-name and multi-address-name input", () => {
    for (const bad of [
      "nobody@example.invalid",
      "old",
      "old@example.com",
      "dup",
      "coryzhao@icloud",
    ]) {
      const r = pickSenderAddress(bad, accounts);
      expect(r, bad).toHaveProperty("error");
    }
  });
});

describe("extractAddress", () => {
  it("takes the angle-bracket address, else the trimmed text", () => {
    expect(extractAddress("Cory Zhao <a@b.c>")).toBe("a@b.c");
    expect(extractAddress(" a@b.c ")).toBe("a@b.c");
  });
});
