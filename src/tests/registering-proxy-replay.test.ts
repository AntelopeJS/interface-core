import { expect } from "chai";

import { RegisteringProxy } from "..";
import { internal } from "../internal";
import { Events, RunWithModuleContext } from "../modules";
import "./without-stub-mode";

describe("RegisteringProxy unregister callback that registers the ID again", () => {
  type Run = (attach: () => void) => void;
  const inProviderContext: Run = (attach) => {
    RunWithModuleContext({ module: "provider", owner: "provider#1" }, attach);
  };
  const outsideAnyContext: Run = (attach) => {
    attach();
  };

  function attachWithFallback(entries: Map<string, string>, run: Run) {
    const proxy = new RegisteringProxy<(id: string, value: string) => void>();
    run(() =>
      proxy.onHandlers(
        (id, value) => entries.set(id, value),
        (id) => {
          const removed = entries.get(id);
          entries.delete(id);
          if (removed !== "fallback") {
            proxy.register(id, "fallback");
          }
        },
        true,
      ),
    );
    return proxy;
  }

  it("can unregister the new entry after a direct unregister", () => {
    const entries = new Map<string, string>();
    const proxy = attachWithFallback(entries, inProviderContext);
    proxy.register("page", "custom");

    proxy.unregister("page");
    expect([...entries]).to.deep.equal([["page", "fallback"]]);

    proxy.unregister("page");
    expect([...entries]).to.deep.equal([]);
  });

  for (const [provider, run] of [
    ["a module", inProviderContext],
    ["code outside any module", outsideAnyContext],
  ] as const) {
    it(`can unregister the new entry after the registrant's destruction, with ${provider} as provider`, () => {
      const entries = new Map<string, string>();
      const proxy = attachWithFallback(entries, run);
      const consumer = { module: "consumer", owner: "consumer#1" };
      RunWithModuleContext(consumer, () => proxy.register("page", "custom"));

      RunWithModuleContext(consumer, () =>
        Events.ModuleDestroyed.emit("consumer"),
      );
      expect([...entries]).to.deep.equal([["page", "fallback"]]);

      proxy.unregister("page");
      expect([...entries]).to.deep.equal([]);
    });
  }
});

describe("RegisteringProxy onRegister replay", () => {
  let savedReporter: typeof internal.runtimeErrorReporter;

  beforeEach(() => {
    savedReporter = internal.runtimeErrorReporter;
  });

  afterEach(() => {
    internal.runtimeErrorReporter = savedReporter;
  });

  it("replays every entry even when an earlier callback throws", () => {
    const proxy = new RegisteringProxy<(id: string, arg: string) => void>();
    proxy.register("a", "alpha");
    proxy.register("b", "beta");
    proxy.register("c", "gamma");

    const seen: string[] = [];
    const errors: Array<{ id: unknown; err: unknown; operation: string }> = [];
    internal.runtimeErrorReporter = (err, details) =>
      errors.push({
        id: details.registrationId,
        err,
        operation: details.operation,
      });

    proxy.onRegister((id, arg) => {
      seen.push(`${id}:${arg}`);
      if (id === "a") {
        throw new Error("boom");
      }
    }, true);

    expect(seen).to.deep.equal(["a:alpha", "b:beta", "c:gamma"]);
    expect(errors).to.have.length(1);
    expect(errors[0].operation).to.equal("register-replay");
    expect(errors[0].id).to.equal("a");
    expect(errors[0].err).to.be.instanceOf(Error);
  });

  it("replays only the stored entries a callback left in place, and a new one once", () => {
    const proxy = new RegisteringProxy<(id: string) => void>();
    proxy.register("parent");
    proxy.register("dropped");
    const seen: string[] = [];

    proxy.onRegister((id) => {
      seen.push(id);
      if (id === "parent") {
        proxy.register("child");
        proxy.unregister("dropped");
      }
    }, true);

    expect(seen).to.deep.equal(["parent", "child"]);
  });

  it("does not require a reporter to remain resilient", () => {
    internal.runtimeErrorReporter = undefined;
    const proxy = new RegisteringProxy<(id: string) => void>();
    proxy.register("a");
    proxy.register("b");

    const seen: string[] = [];
    proxy.onRegister((id) => {
      seen.push(String(id));
      if (id === "a") throw new Error("boom");
    }, true);

    expect(seen).to.deep.equal(["a", "b"]);
  });

  it("keeps legacy split handlers on the same manual route", () => {
    const proxy = new RegisteringProxy<(id: string) => void>(
      "test.split-manual-handlers",
    );
    const calls: string[] = [];

    proxy.onRegister((id) => calls.push(`register:${id}`), true);
    proxy.onUnregister((id) => calls.push(`unregister:${id}`));
    proxy.register("item");
    proxy.unregister("item");

    expect(calls).to.deep.equal(["register:item", "unregister:item"]);
  });
});
