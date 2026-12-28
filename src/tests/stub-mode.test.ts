import { assert, expect } from "chai";

import { internal } from "../internal";
import { AsyncProxy, isMissingProviderError, RegisteringProxy } from "..";

describe("test stub mode", () => {
  afterEach(() => {
    internal.testStubMode = false;
  });

  describe("AsyncProxy", () => {
    it("rejects with error when called without callback in stub mode", async () => {
      internal.testStubMode = true;
      const proxy = new AsyncProxy();

      let thrown: unknown;
      try {
        await proxy.call();
      } catch (error) {
        thrown = error;
      }

      assert(isMissingProviderError(thrown));
      expect(thrown.message).to.include("without implementation");
    });
  });

  describe("RegisteringProxy", () => {
    it("throws MissingProviderError when registering without callback in stub mode", () => {
      internal.testStubMode = true;
      const proxy = new RegisteringProxy<(id: string) => void>();

      let thrown: unknown;
      try {
        proxy.register("id1");
      } catch (error) {
        thrown = error;
      }

      assert(isMissingProviderError(thrown));
    });
  });
});
