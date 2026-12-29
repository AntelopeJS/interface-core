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

describe("RegisteringProxy register callback that throws", () => {
  type Register = (id: string, value: string) => void;

  function replayedTo(proxy: RegisteringProxy<Register>) {
    const entries: string[][] = [];
    proxy.onHandlers(
      (id, value) => entries.push([id, value]),
      () => {},
      true,
    );
    return entries;
  }

  it("does not replay the refused entry to the next provider", () => {
    const proxy = new RegisteringProxy<Register>();
    proxy.onRegister((id) => {
      if (id === "refused") {
        throw new Error("refused");
      }
    }, true);
    proxy.register("accepted", "first");

    expect(() => proxy.register("refused", "second")).to.throw("refused");

    expect(replayedTo(proxy)).to.deep.equal([["accepted", "first"]]);
  });

  it("keeps the accepted entry when registering its ID again is refused", () => {
    const proxy = new RegisteringProxy<Register>();
    const accepted = new Set<string>();
    proxy.onRegister((id) => {
      if (accepted.has(id)) {
        throw new Error("duplicate");
      }
      accepted.add(id);
    }, true);
    proxy.register("page", "first");

    expect(() => proxy.register("page", "second")).to.throw("duplicate");

    expect(replayedTo(proxy)).to.deep.equal([["page", "first"]]);
  });

  it("keeps the entry the callback registered under the same ID before it threw", () => {
    const proxy = new RegisteringProxy<Register>();
    proxy.onRegister((id, value) => {
      if (value !== "fallback") {
        proxy.register(id, "fallback");
        throw new Error("replaced");
      }
    }, true);

    expect(() => proxy.register("page", "custom")).to.throw("replaced");

    expect(replayedTo(proxy)).to.deep.equal([["page", "fallback"]]);
  });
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
});
