import { afterEach, describe, expect, it } from "vitest";
import { maxPlansPerUser } from "./env";

describe("maxPlansPerUser", () => {
  const original = process.env.MAX_PLANS_PER_USER;
  afterEach(() => {
    if (original === undefined) delete process.env.MAX_PLANS_PER_USER;
    else process.env.MAX_PLANS_PER_USER = original;
  });

  it("defaults to 2", () => {
    delete process.env.MAX_PLANS_PER_USER;
    expect(maxPlansPerUser()).toBe(2);
    process.env.MAX_PLANS_PER_USER = " ";
    expect(maxPlansPerUser()).toBe(2);
  });

  it("reads a whole number", () => {
    process.env.MAX_PLANS_PER_USER = "5";
    expect(maxPlansPerUser()).toBe(5);
  });

  it("refuses anything else rather than turning the cap off", () => {
    for (const value of ["abc", "2.5", "-1"]) {
      process.env.MAX_PLANS_PER_USER = value;
      expect(() => maxPlansPerUser()).toThrow(/MAX_PLANS_PER_USER must be a whole number/);
    }
  });
});
