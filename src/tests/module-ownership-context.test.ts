import { expect } from "chai";

import { Events, RunWithModuleContext } from "../modules";
import {
  AsyncProxy,
  EventProxy,
  GetResponsibleModule,
  isModuleContextInvalidatedError,
  RunWithResponsibleModule,
} from "..";
import "./without-stub-mode";

function runDetached(
  module: string,
  callback: () => void,
): Promise<Error | undefined> {
  return new Promise((resolve, reject) => {
    RunWithResponsibleModule(module, () => {
      setImmediate(() => {
        try {
          callback();
          resolve(undefined);
        } catch (error) {
          if (error instanceof Error) {
            resolve(error);
          } else {
            reject(error);
          }
        }
      });
    });
  });
}

function countStackCaptures() {
  const descriptor = Object.getOwnPropertyDescriptor(
    Error,
    "captureStackTrace",
  );
  const original = Error.captureStackTrace.bind(Error);
  let captures = 0;
  Error.captureStackTrace = (...args) => {
    captures += 1;
    original(...args);
  };
  return {
    captures: () => captures,
    restore: () => {
      if (descriptor) {
        Object.defineProperty(Error, "captureStackTrace", descriptor);
      }
    },
  };
}

describe("explicit module ownership", () => {
  it("resolves without capturing a stack", () => {
    const stackCaptures = countStackCaptures();

    try {
      expect(
        RunWithResponsibleModule("module-a", () => GetResponsibleModule()),
      ).to.equal("module-a");
      expect(stackCaptures.captures()).to.equal(0);
    } finally {
      stackCaptures.restore();
    }
  });

  it("reports no module outside a context, without capturing a stack", () => {
    const stackCaptures = countStackCaptures();

    try {
      expect(GetResponsibleModule()).to.equal(undefined);
      expect(stackCaptures.captures()).to.equal(0);
    } finally {
      stackCaptures.restore();
    }
  });

  it("restores ownership when nested work throws", () => {
    RunWithResponsibleModule("outer", () => {
      expect(() =>
        RunWithResponsibleModule("inner", () => {
          throw new Error("boom");
        }),
      ).to.throw("boom");
      expect(GetResponsibleModule()).to.equal("outer");
    });
  });

  it("does not let detached work register after module destruction", async () => {
    const events = new EventProxy<() => void>();
    let calls = 0;
    const registration = runDetached("detached-module", () => {
      events.register(() => {
        calls += 1;
      });
    });

    Events.ModuleDestroyed.emit("detached-module");
    const error = await registration;
    events.emit();

    expect(isModuleContextInvalidatedError(error)).to.equal(true);
    expect(calls).to.equal(0);
  });

  it("keeps old work invalid after reloading the same module", async () => {
    const events = new EventProxy<(source: string) => void>();
    const calls: string[] = [];
    const oldRegistration = runDetached("reload-module", () => {
      RunWithResponsibleModule("reload-module", () => {
        events.register(() => calls.push("old"));
      });
    });

    Events.ModuleDestroyed.emit("reload-module");
    RunWithResponsibleModule("reload-module", () => {
      events.register(() => calls.push("new"));
    });
    const oldError = await oldRegistration;
    events.emit("event");

    expect(isModuleContextInvalidatedError(oldError)).to.equal(true);
    expect(calls).to.deep.equal(["new"]);
  });
});

describe("explicit module ownership of concurrent and nested work", () => {
  it("invalidates only the destroyed nested context", async () => {
    const calls: string[] = [];
    const events = new EventProxy<() => void>();
    let inner: Promise<unknown> | undefined;
    const outer = RunWithResponsibleModule("outer-module", () => {
      inner = runDetached("inner-module", () =>
        events.register(() => calls.push("inner")),
      );
      return runDetached("outer-module", () =>
        events.register(() => calls.push("outer")),
      );
    });

    Events.ModuleDestroyed.emit("outer-module");
    expect(isModuleContextInvalidatedError(await outer)).to.equal(true);
    expect(await inner).to.equal(undefined);
    events.emit();
    expect(calls).to.deep.equal(["inner"]);
  });

  it("does not let stale providers replace a reloaded provider", async () => {
    const proxy = new AsyncProxy<() => string>();
    const staleAttachment = runDetached("provider-module", () =>
      proxy.onCall(() => "stale"),
    );

    Events.ModuleDestroyed.emit("provider-module");
    RunWithResponsibleModule("provider-module", () =>
      proxy.onCall(() => "reloaded"),
    );

    expect(isModuleContextInvalidatedError(await staleAttachment)).to.equal(
      true,
    );
    expect(await proxy.call()).to.equal("reloaded");
  });

  it("invalidates provider-aware module contexts", async () => {
    const proxy = new AsyncProxy<() => string>();
    const staleAttachment = new Promise<unknown>((resolve) => {
      RunWithModuleContext(
        { module: "routed-module", provider: "routed-provider" },
        () => {
          setImmediate(() => {
            try {
              proxy.onCall(() => "stale");
              resolve(undefined);
            } catch (error) {
              resolve(error);
            }
          });
        },
      );
    });

    Events.ModuleDestroyed.emit("routed-module");

    expect(isModuleContextInvalidatedError(await staleAttachment)).to.equal(
      true,
    );
  });
});
