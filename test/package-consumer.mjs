import { tmpdir } from "node:os";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";

const repository = dirname(dirname(fileURLToPath(import.meta.url)));
const typescriptCompiler = createRequire(import.meta.url).resolve(
  "typescript/bin/tsc",
);

/**
 * The pnpm that runs this script, as a command and its leading arguments. A
 * JavaScript entry runs on this Node, so Windows needs no `.cmd` launcher.
 *
 * @returns {[string, string[]]}
 */
function pnpmCommand() {
  const entry = process.env.npm_execpath;
  if (entry === undefined) {
    throw new Error("Run this script through pnpm: pnpm run test:package.");
  }
  return /\.[cm]?js$/u.test(entry) ? [process.execPath, [entry]] : [entry, []];
}

const [pnpm, pnpmArguments] = pnpmCommand();
const temporary = mkdtempSync(join(tmpdir(), "interface-core-consumer-"));

/**
 * @param {string} command
 * @param {string[]} args
 * @param {string} cwd
 * @param {NodeJS.ProcessEnv} [env]
 */
function run(command, args, cwd, env = process.env) {
  execFileSync(command, args, { cwd, env, stdio: "inherit" });
}

/**
 * @param {string} tarball
 */
function createConsumer(tarball) {
  writeFileSync(
    join(temporary, "package.json"),
    JSON.stringify({
      name: "interface-core-package-consumer",
      private: true,
      dependencies: {
        "@antelopejs/interface-core": `file:${tarball}`,
      },
    }),
  );
  writeFileSync(
    join(temporary, "contract-root-first.cjs"),
    createConsumerSource(rootFirstImports),
  );
  writeFileSync(
    join(temporary, "contract-subpaths-first.cjs"),
    createConsumerSource(subpathsFirstImports),
  );
  writeFileSync(join(temporary, "contract.ts"), typeConsumerSource);
}

const typeConsumerSource = `
import {
  GetRuntimeInfo,
  ListModules,
  type InterfaceConnection,
} from "@antelopejs/interface-core";
import type { AntelopeTestConfig } from "@antelopejs/interface-core/config";
import type { ModuleExecutionContext } from "@antelopejs/interface-core/modules";

type KeyOfAnyMember<T> = T extends unknown ? keyof T : never;
type SetupOverrides = Exclude<
  Awaited<ReturnType<NonNullable<AntelopeTestConfig["setup"]>>>,
  undefined
>;
type SetupOverrideKey = KeyOfAnyMember<SetupOverrides>;

const connection: InterfaceConnection = {
  path: "example",
  provider: "provider",
  selected: true,
};
const context: ModuleExecutionContext = {
  module: "provider",
  owner: "provider#1",
};
const setupOverride: SetupOverrideKey = "cacheFolder";
const setupTakesTestSection: "test" extends SetupOverrideKey ? true : false =
  false;
void connection;
void context;
void setupOverride;
void setupTakesTestSection;
void GetRuntimeInfo;
void ListModules;
`;

const rootFirstImports = `
const core = require("@antelopejs/interface-core");
const modules = require("@antelopejs/interface-core/modules");
const runtime = require("@antelopejs/interface-core/runtime");
`;

const subpathsFirstImports = `
const modules = require("@antelopejs/interface-core/modules");
const runtime = require("@antelopejs/interface-core/runtime");
const core = require("@antelopejs/interface-core");
`;

/**
 * @param {string} imports
 */
function createConsumerSource(imports) {
  return `
const assert = require("node:assert/strict");
${imports}
const { internal } = require("@antelopejs/interface-core/internal");

assert.equal(core.GetRuntimeInfo, runtime.GetRuntimeInfo);
assert.equal(core.RegisterDevServer, runtime.RegisterDevServer);
assert.equal(core.ListModules, modules.ListModules);
assert.equal(core.GetModuleInfo, modules.GetModuleInfo);
assert.equal(core.Events, modules.Events);
assert.equal(core.IsInterfaceProxy(core.GetRuntimeInfo.proxy), true);
assert.equal(core.IsInterfaceProxy(core.ListModules.proxy), true);
assert.equal(core.GetInterfaceProxyIdentity(core.GetRuntimeInfo.proxy), "async:runtime.GetRuntimeInfo");
assert.equal(core.GetInterfaceProxyIdentity(core.ListModules.proxy), "async:modules.ListModules");

const proxy = core.InterfaceFunction("package-consumer.context");
const providerContext = { module: "provider", owner: "provider#old", provider: "provider" };
const consumerContext = {
  module: "consumer",
  owner: "consumer#1",
};

modules.RunWithModuleContext(providerContext, () => {
  core.ImplementInterface({ GetValue: proxy }, {
    GetValue: async () => {
      await Promise.resolve();
      return modules.GetModuleContext();
    },
  });
});

(async () => {
  const oldContext = await modules.RunWithModuleContext(consumerContext, () => proxy());
  assert.equal(oldContext.module, "provider");
  assert.equal(oldContext.owner, "provider#old");
  assert.equal(oldContext.provider, "provider");

  modules.RunWithModuleContext(
    { module: "provider", owner: "provider#new", provider: "provider" },
    () => core.ImplementInterface({ GetValue: proxy }, {
      GetValue: () => modules.GetModuleContext().owner,
    }),
  );
  modules.RunWithModuleContext(providerContext, () => {
    modules.Events.ModuleDestroyed.emit("provider");
  });
  const replacement = await modules.RunWithModuleContext(consumerContext, () => proxy());
  assert.equal(replacement, "provider#new");

  internal.interfaceConnections.consumer = {
    example: [{ path: "example", provider: "provider", selected: true }],
  };
  const metadata = modules.RunWithModuleContext(consumerContext, () =>
    core.GetInterfaceInstances("example"),
  );
  assert.deepEqual(metadata, [
    { path: "example", provider: "provider", selected: true },
  ]);
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
`;
}

/**
 * @param {unknown} value
 * @returns {value is { filename: string }}
 */
function isPackResult(value) {
  return (
    typeof value === "object" &&
    value !== null &&
    "filename" in value &&
    typeof value.filename === "string"
  );
}

try {
  /** @type {unknown} */
  const packed = JSON.parse(
    execFileSync(
      pnpm,
      [...pnpmArguments, "pack", "--pack-destination", temporary, "--json"],
      {
        cwd: repository,
        encoding: "utf8",
        env: { ...process.env, npm_config_ignore_scripts: "true" },
        stdio: ["ignore", "pipe", "inherit"],
      },
    ),
  );
  if (!isPackResult(packed)) {
    throw new TypeError("pnpm pack --json printed no filename.");
  }
  createConsumer(packed.filename);
  run(
    pnpm,
    [
      ...pnpmArguments,
      "install",
      "--ignore-workspace",
      "--frozen-lockfile=false",
    ],
    temporary,
  );
  run(
    process.execPath,
    [
      typescriptCompiler,
      "--noEmit",
      "--strict",
      "--skipLibCheck",
      "--target",
      "ES2022",
      "--module",
      "commonjs",
      "--moduleResolution",
      "node",
      "contract.ts",
    ],
    temporary,
  );
  run(process.execPath, ["contract-root-first.cjs"], temporary);
  run(process.execPath, ["contract-subpaths-first.cjs"], temporary);
} finally {
  rmSync(temporary, { force: true, recursive: true });
}
