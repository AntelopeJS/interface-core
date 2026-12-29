import { expect } from "chai";

import { Events, GetModuleContext, RunWithModuleContext } from "../modules";
import { internal, type RuntimeErrorDetails } from "../internal";
import { rejectionOf } from "./rejection";
import {
  AsyncProxy,
  EventProxy,
  isProviderQueueFullError,
  RegisteringProxy,
} from "..";
import "./without-stub-mode";

describe("bounded queues and resilient cleanup", () => {
  const originalQueueLimit = internal.maxPendingOperations;
  let originalReporter: typeof internal.runtimeErrorReporter;

  beforeEach(() => {
    originalReporter = internal.runtimeErrorReporter;
  });

  afterEach(() => {
    internal.maxPendingOperations = originalQueueLimit;
    internal.runtimeErrorReporter = originalReporter;
  });

  it("bounds missing-provider call queues while preserving queued bootstrap calls", async () => {
    internal.maxPendingOperations = 2;
    const proxy = new AsyncProxy<(value: number) => number>("test.call-bound");
    const first = proxy.call(1);
    const second = proxy.call(2);

    await rejectionOf(proxy.call(3), isProviderQueueFullError);
    proxy.onCall((value) => value * 2, true);

    expect(await Promise.all([first, second])).to.deep.equal([2, 4]);
  });

  it("keeps more registrations than the default pending limit", () => {
    const proxy = new RegisteringProxy<(id: number) => void>(
      "test.registration-default-limit",
    );
    const count = internal.maxPendingOperations + 1;
    for (let id = 0; id < count; id++) {
      proxy.register(id);
    }
    const replayed: number[] = [];
    proxy.onRegister((id) => replayed.push(id), true);

    expect(replayed).to.have.length(count);
  });

  it("continues registration cleanup after an unregister callback throws", () => {
    const proxy = new RegisteringProxy<(id: string) => void>(
      "test.cleanup-errors",
    );
    const unregistered: string[] = [];
    const errors: Array<{ error: unknown; details: RuntimeErrorDetails }> = [];
    internal.runtimeErrorReporter = (error, details) => {
      errors.push({ error, details });
    };
    RunWithModuleContext({ module: "provider" }, () => {
      proxy.onHandlers(
        () => undefined,
        (id) => {
          unregistered.push(id);
          if (id === "first") {
            throw new Error("cleanup failed");
          }
        },
      );
    });
    RunWithModuleContext({ module: "consumer" }, () => {
      proxy.register("first");
      proxy.register("second");
    });

    Events.ModuleDestroyed.emit("consumer");

    expect(unregistered).to.deep.equal(["first", "second"]);
    expect(
      errors.some(({ details }) => details.operation === "unregister"),
    ).to.equal(true);
  });

  it("keeps a handler registered during an emission for the next one", () => {
    const event = new EventProxy<(value: number) => void>(
      "test.register-during-emission",
    );
    const received: number[] = [];
    event.register((value) => {
      if (value === 1) {
        event.register((later) => received.push(later));
      }
    });

    event.emit(1);
    event.emit(2);

    expect(received).to.deep.equal([2]);
  });

  it("continues event delivery and reports handler errors", () => {
    const event = new EventProxy<() => void>("test.event-errors");
    const calls: string[] = [];
    const operations: string[] = [];
    internal.runtimeErrorReporter = (_, details) => {
      operations.push(details.operation);
    };
    event.register(() => {
      calls.push("first");
      throw new Error("event failed");
    });
    event.register(() => calls.push("second"));

    event.emit();

    expect(calls).to.deep.equal(["first", "second"]);
    expect(operations).to.include("event-emit");
  });
});

describe("the cleanups the runtime keeps for attachments", () => {
  it("forgets the cleanup of an attachment once it is detached or replaced", () => {
    const owner = "provider#forgotten";
    const call = new AsyncProxy<() => string>("test.forgotten-call");
    const pages = new RegisteringProxy<(id: string) => void>(
      "test.forgotten-pages",
    );
    const trackedCleanups = () => [
      internal.knownAsync.get(owner)?.size ?? 0,
      internal.knownRegisters.get(owner)?.size ?? 0,
    ];
    const noop = () => undefined;

    RunWithModuleContext({ module: "provider", owner }, () => {
      const callLease = call.onCall(() => "first");
      const pagesLease = pages.onHandlers(noop, noop);
      call.onCall(() => "second");
      pages.onRegister(noop);
      expect(trackedCleanups()).to.deep.equal([1, 2]);

      call.detach(callLease);
      pages.detach(pagesLease);
      expect(trackedCleanups()).to.deep.equal([1, 1]);

      call.detach();
      pages.detach();
      expect(trackedCleanups()).to.deep.equal([0, 0]);
    });
  });
});

describe("emitting to some handlers only", () => {
  let originalReporter: typeof internal.runtimeErrorReporter;

  beforeEach(() => {
    originalReporter = internal.runtimeErrorReporter;
  });

  afterEach(() => {
    internal.runtimeErrorReporter = originalReporter;
  });

  it("calls only the handlers whose registration context is accepted", () => {
    const event = new EventProxy<(value: number) => void>("test.emit-to");
    const calls: string[] = [];
    const seen: (string | undefined)[] = [];
    RunWithModuleContext({ module: "kept", owner: "kept#emit-to" }, () =>
      event.register((value) => calls.push(`kept ${value}`)),
    );
    RunWithModuleContext({ module: "skipped", owner: "skipped#emit-to" }, () =>
      event.register(() => calls.push("skipped")),
    );
    event.register((value) => calls.push(`outside ${value}`));

    RunWithModuleContext({ module: "emitter", owner: "emitter#emit-to" }, () =>
      event.emitTo((context) => {
        seen.push(context?.owner);
        return context?.module !== "skipped";
      }, 7),
    );

    expect(seen).to.deep.equal(["kept#emit-to", "skipped#emit-to", undefined]);
    expect(calls).to.deep.equal(["kept 7", "outside 7"]);
  });

  it("calls a shared handler in the context of an accepted owner", () => {
    const event = new EventProxy<() => void>("test.emit-to-shared");
    const calls: (string | undefined)[] = [];
    const handler = () => calls.push(GetModuleContext()?.module);
    for (const module of ["first", "second"]) {
      RunWithModuleContext({ module, owner: `${module}#shared` }, () =>
        event.register(handler),
      );
    }

    event.emitTo((context) => context?.module === "second");

    expect(calls).to.deep.equal(["second"]);
  });

  it("reaches later handlers when a handler or accepts throws", () => {
    const event = new EventProxy<() => void>("test.emit-to-errors");
    const calls: string[] = [];
    const reported: string[] = [];
    internal.runtimeErrorReporter = (error, details) => {
      reported.push(`${details.module}: ${String(error)}`);
    };
    for (const module of ["unreadable", "failing", "last"]) {
      RunWithModuleContext({ module, owner: `${module}#errors` }, () =>
        event.register(() => {
          calls.push(module);
          if (module === "failing") {
            throw new Error("handler failed");
          }
        }),
      );
    }

    event.emitTo((context) => {
      if (context?.module === "unreadable") {
        throw new Error("accepts failed");
      }
      return true;
    });

    expect(calls).to.deep.equal(["failing", "last"]);
    expect(reported).to.deep.equal([
      "unreadable: Error: accepts failed",
      "failing: Error: handler failed",
    ]);
  });
});
