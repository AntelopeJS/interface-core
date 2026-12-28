import { expect } from "chai";

import * as runtime from "../runtime";
import { type AsyncProxy, ImplementInterface, IsInterfaceProxy } from "..";
import {
  type DevServerEndpoint,
  GetRuntimeInfo,
  RegisterDevServer,
  type RuntimeInfo,
} from "../runtime";

interface ProxiedFunction {
  proxy: AsyncProxy;
}

type RuntimeFunction = typeof GetRuntimeInfo | typeof RegisterDevServer;

function hasProxy(
  func: RuntimeFunction,
): func is RuntimeFunction & ProxiedFunction {
  return "proxy" in func && IsInterfaceProxy(func.proxy, "async");
}

function resetProxy(func: RuntimeFunction) {
  if (!hasProxy(func)) {
    throw new TypeError("Interface function carries no proxy.");
  }
  func.proxy.detach();
}

describe("runtime interface", () => {
  afterEach(() => {
    resetProxy(GetRuntimeInfo);
    resetProxy(RegisterDevServer);
  });

  it("resolves GetRuntimeInfo with the implementation result", async () => {
    const info: RuntimeInfo = {
      dev: true,
      projectPath: "/tmp/project",
      env: "default",
    };
    ImplementInterface(runtime, {
      GetRuntimeInfo: () => info,
      RegisterDevServer: () => undefined,
    });

    expect(await GetRuntimeInfo()).to.deep.equal(info);
  });

  it("passes name and endpoints to the RegisterDevServer implementation", async () => {
    const received: Array<[string, DevServerEndpoint[]]> = [];
    ImplementInterface(runtime, {
      GetRuntimeInfo: () => ({
        dev: false,
        projectPath: "/tmp/project",
        env: "test",
      }),
      RegisterDevServer: (name, endpoints) => {
        received.push([name, endpoints]);
      },
    });

    const endpoints: DevServerEndpoint[] = [
      { protocol: "http", host: "localhost", port: 5011 },
    ];
    await RegisterDevServer("api", endpoints);

    expect(received).to.deep.equal([["api", endpoints]]);
  });
});
