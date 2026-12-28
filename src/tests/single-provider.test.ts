import { expect } from "chai";

import { AsyncProxy, RunWithModuleContext } from "..";
import "./without-stub-mode";

describe("single-provider proxies", () => {
  it("keeps its state on the proxy, apart from another proxy declared with the same identity", async () => {
    const first = new AsyncProxy<() => string>("test.same-identity");
    const second = new AsyncProxy<() => string>("test.same-identity");
    RunWithModuleContext({ module: "provider-a" }, () => {
      first.onCall(() => "a");
    });
    RunWithModuleContext({ module: "provider-b" }, () => {
      second.onCall(() => "b");
    });

    expect(await Promise.all([first.call(), second.call()])).to.deep.equal([
      "a",
      "b",
    ]);
  });
});
