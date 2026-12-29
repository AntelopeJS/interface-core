import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { expect } from "chai";
import { ImplementInterface } from "..";

type Load = (path: string) => {
  declaration: { greet: () => Promise<string> };
};

const requireModule: Load = createRequire(__filename);

const core = JSON.stringify(resolve(__dirname, "../index.js"));

describe("implementInterface with the ES module namespace of an interface", () => {
  let directory: string;

  before(() => {
    directory = mkdtempSync(join(tmpdir(), "interface-namespace-"));
  });

  after(() => {
    rmSync(directory, { force: true, recursive: true });
  });

  function load(file: string, source: string) {
    writeFileSync(join(directory, file), source);
    const importer = join(directory, `import-${file}.mjs`);
    writeFileSync(importer, `export * as declaration from "./${file}";`);
    return requireModule(importer).declaration;
  }

  it("attaches to a CommonJS interface", async () => {
    const declaration = load(
      "commonjs.cjs",
      `const { InterfaceFunction } = require(${core});
      exports.greet = InterfaceFunction();`,
    );

    ImplementInterface(declaration, { greet: async () => "hello" });

    expect(await declaration.greet()).to.equal("hello");
  });

  it("keeps the default export of a CommonJS interface", async () => {
    const declaration = load(
      "commonjs-default.cjs",
      `const { InterfaceFunction } = require(${core});
      Object.defineProperty(exports, "__esModule", { value: true });
      exports.default = { greet: InterfaceFunction() };`,
    );

    expect(() => ImplementInterface(declaration, {})).to.throw(
      "implementation.default.greet",
    );
  });

  it("keeps the default export of an ES module interface", async () => {
    const declaration = load(
      "module-default.mjs",
      `import core from ${JSON.stringify(pathToFileURL(resolve(__dirname, "../index.js")).href)};
      export default { greet: core.InterfaceFunction() };`,
    );

    expect(() => ImplementInterface(declaration, {})).to.throw(
      "implementation.default.greet",
    );
  });
});
