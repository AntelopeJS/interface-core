import { expect } from "chai";

import { EventProxy, GetResponsibleModule, RegisteringProxy } from "..";
import eventLog, { type Log } from "../logging/listener";
import { Logging } from "../logging";
import { Events, RunWithModuleContext } from "../modules";

describe("errors the runtime catches, with no runtime error reporter", () => {
  let logs: Log[];
  const collect = (log: Log) => {
    logs.push(log);
  };
  const fail = () => {
    throw new Error("handler failed");
  };
  const errorLines = () =>
    logs
      .filter(({ levelId }) => levelId === Logging.Level.ERROR)
      .map(({ args }) => args.map(String).join(" "));

  beforeEach(() => {
    logs = [];
    eventLog.register(collect);
  });

  afterEach(() => {
    eventLog.unregister(collect);
  });

  it("logs the error of an event handler with its module and event", () => {
    const event = new EventProxy<() => void>("test.logged-event");
    RunWithModuleContext({ module: "consumer" }, () => event.register(fail));

    event.emit();

    expect(errorLines()).to.deep.equal([
      'event-emit failed on event:test.logged-event for module "consumer": Error: handler failed',
    ]);
  });

  it("logs the error of a replayed registration and of a release", () => {
    const proxy = new RegisteringProxy<(id: string) => void>("test.logged");
    const consumer = { module: "consumer", owner: "consumer#logged" };
    RunWithModuleContext(consumer, () => proxy.register("page"));

    proxy.onHandlers(fail, fail, true);
    RunWithModuleContext(consumer, () =>
      Events.ModuleDestroyed.emit("consumer"),
    );

    expect(errorLines()).to.deep.equal([
      'register-replay failed on registering:test.logged for module "consumer": Error: handler failed',
      'unregister failed on registering:test.logged for module "consumer": Error: handler failed',
    ]);
  });

  it("logs the error of a failing log listener once, to the other listeners", () => {
    eventLog.register(fail);
    try {
      Logging.Info("hello");
    } finally {
      eventLog.unregister(fail);
    }

    expect(logs.map(({ args }) => args[0])).to.include("hello");
    expect(errorLines()).to.have.length(1);
    expect(errorLines()[0]).to.include("handler failed");
  });

  it("logs outside the module context, which the emission can have invalidated", () => {
    const contexts: unknown[] = [];
    const readContext = () => {
      contexts.push(GetResponsibleModule());
    };
    const owner = { module: "gone", owner: "gone#logged" };
    Events.ModuleDestroyed.register(fail);
    eventLog.register(readContext);
    try {
      RunWithModuleContext(owner, () => Events.ModuleDestroyed.emit("gone"));
    } finally {
      eventLog.unregister(readContext);
      Events.ModuleDestroyed.unregister(fail);
    }

    expect(contexts).to.deep.equal([undefined]);
  });
});
