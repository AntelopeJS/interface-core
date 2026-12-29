import { expect } from "chai";

import type { ImportOverride } from "../config";
import type { ModuleDefinition, ModuleInfo } from "../modules";

describe("Module override types", () => {
  const source = { type: "local", path: "./modules/app" };
  const info: ModuleInfo = {
    source,
    config: {},
    disabledExports: [],
    importOverrides: { database: ["postgres"] },
    status: "active",
    localPath: "/app",
  };

  it("should read the overrides of a definition as a map of module IDs", () => {
    const definition: ModuleDefinition = info;
    const providers: string[] = Object.values(
      definition.importOverrides ?? {},
    ).flat();

    expect(providers).to.deep.equal(["postgres"]);
  });

  it("should take the connections and export priorities a module reports", () => {
    const connections: ImportOverride[] = [
      { interface: "database", source: "postgres" },
      { interface: "cache", id: "sessions" },
    ];
    const reported: ModuleInfo = {
      ...info,
      connections,
      exportPriority: { database: 10 },
    };
    const definition: ModuleDefinition = reported;

    expect(definition.connections).to.equal(connections);
  });
});
