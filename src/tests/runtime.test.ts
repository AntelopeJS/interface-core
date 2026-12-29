import { expect } from "chai";

import * as runtime from "../runtime";
import { ImplementInterface, ReleaseOwner, RunWithModuleContext } from "..";
import {
  type DevServerEndpoint,
  GetRuntimeInfo,
  RegisterDevServer,
  type RuntimeInfo,
} from "../runtime";

const OWNER = "test.runtime";

describe("runtime interface", () => {
  afterEach(() => {
    ReleaseOwner(OWNER);
  });

  it("resolves GetRuntimeInfo with the implementation result", async () => {
    const info: RuntimeInfo = {
      dev: true,
      projectPath: "/tmp/project",
      env: "default",
    };
    RunWithModuleContext({ module: OWNER }, () =>
      ImplementInterface(runtime, {
        GetRuntimeInfo: () => info,
        RegisterDevServer: () => undefined,
      }),
    );

    expect(await GetRuntimeInfo()).to.deep.equal(info);
  });

  it("passes name and endpoints to the RegisterDevServer implementation", async () => {
    const received: Array<[string, DevServerEndpoint[]]> = [];
    RunWithModuleContext({ module: OWNER }, () =>
      ImplementInterface(runtime, {
        GetRuntimeInfo: () => ({
          dev: false,
          projectPath: "/tmp/project",
          env: "test",
        }),
        RegisterDevServer: (name, endpoints) => {
          received.push([name, endpoints]);
        },
      }),
    );

    const endpoints: DevServerEndpoint[] = [
      { protocol: "http", host: "localhost", port: 5011 },
    ];
    await RegisterDevServer("api", endpoints);

    expect(received).to.deep.equal([["api", endpoints]]);
  });
});
