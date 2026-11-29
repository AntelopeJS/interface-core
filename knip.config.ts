import { antelopeKnipConfig } from "@antelopejs/tooling-configs/knip";

/**
 * `Logging` is exported both named and as the default, and consumers across
 * the ecosystem use both spellings, so the duplicate is published contract.
 */
const loggingDuplicateIssues = { "src/logging/index.ts": ["duplicates"] };

/**
 * `tsconfig.json` maps fast-check's `pure-rand/types/*` type imports onto
 * `pure-rand`, because `moduleResolution: node` ignores its exports map.
 */
const tsconfigMappedDependencies = ["pure-rand"];

const config = antelopeKnipConfig({
  ignoreDependencies: tsconfigMappedDependencies,
});
config.ignoreIssues = loggingDuplicateIssues;
export default config;
