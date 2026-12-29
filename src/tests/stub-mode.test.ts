import { expect } from "chai";

import { internal } from "../internal";
import { rejectionOf } from "./rejection";
import { AsyncProxy, isMissingProviderError, RegisteringProxy } from "..";

describe("test stub mode", () => {
  afterEach(() => {
    internal.testStubMode = false;
  });

  describe("AsyncProxy", () => {
    it("rejects with error when called without callback in stub mode", async () => {
      internal.testStubMode = true;
      const proxy = new AsyncProxy();

      const thrown = await rejectionOf(proxy.call(), isMissingProviderError);

      expect(thrown.message).to.include("without implementation");
    });
  });

  describe("RegisteringProxy", () => {
    it("throws MissingProviderError when registering without callback in stub mode", () => {
      internal.testStubMode = true;
      const proxy = new RegisteringProxy<(id: string) => void>();

      expect(() => proxy.register("id1"))
        .to.throw()
        .that.satisfies(isMissingProviderError);
    });
  });
});
