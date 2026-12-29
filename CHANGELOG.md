# Changelog

## v0.5.8

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.5.7...v0.5.8)

### 🚀 Enhancements

- **proxies:** Emit an event to some handlers only ([#166](https://github.com/AntelopeJS/interface-core/pull/166))

### 🩹 Fixes

- **proxies:** Do not replay a registration its provider refused ([#163](https://github.com/AntelopeJS/interface-core/pull/163))
- **proxies:** Attach to a CommonJS interface imported from an ES module ([#165](https://github.com/AntelopeJS/interface-core/pull/165))

### 💅 Refactors

- Remove redundant helpers, duplicate tests, and unused config ([#164](https://github.com/AntelopeJS/interface-core/pull/164))

### 🏡 Chore

- **deps:** Update dependency @antelopejs/core to v1.27.2 ([#162](https://github.com/AntelopeJS/interface-core/pull/162))

### ❤️ Contributors

- Antony Rizzitelli

## v0.5.7

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.5.6...v0.5.7)

### 🩹 Fixes

- **proxies:** Repair eight attachment, replay and queue defects ([#155](https://github.com/AntelopeJS/interface-core/pull/155))
- **proxies:** Log the errors no caller can catch ([#157](https://github.com/AntelopeJS/interface-core/pull/157))
- **proxies:** Release exactly what a destroyed module registered ([#158](https://github.com/AntelopeJS/interface-core/pull/158))
- **proxies:** Keep the current provider when its replacement fails to attach ([#159](https://github.com/AntelopeJS/interface-core/pull/159))

### 🏡 Chore

- **deps:** Update antelopejs packages ([#153](https://github.com/AntelopeJS/interface-core/pull/153))
- **deps:** Update dependency @antelopejs/core to v1.27.1 ([#154](https://github.com/AntelopeJS/interface-core/pull/154))

### ✅ Tests

- Pass under ajs module test, and correct two false texts ([#160](https://github.com/AntelopeJS/interface-core/pull/160))
- Drop 38 redundant tests and stop test-only changes from building every consumer ([#161](https://github.com/AntelopeJS/interface-core/pull/161))

### ❤️ Contributors

- Antony Rizzitelli

## v0.5.6

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.5.5...v0.5.6)

### 🚀 Enhancements

- **modules:** Accept an override list and export priorities ([#152](https://github.com/AntelopeJS/interface-core/pull/152))

### 🏡 Chore

- **deps:** Update dependency @antelopejs/tooling-configs to v0.11.9 ([#143](https://github.com/AntelopeJS/interface-core/pull/143))
- **deps:** Update dependency @antelopejs/core to v1.26.1 ([#146](https://github.com/AntelopeJS/interface-core/pull/146))
- **deps:** Update pnpm to v10.34.10 ([#147](https://github.com/AntelopeJS/interface-core/pull/147))
- **deps:** Update dependency @antelopejs/tooling-configs to v0.11.10 ([#148](https://github.com/AntelopeJS/interface-core/pull/148))
- **deps:** Update dependency @antelopejs/tooling-configs to v0.11.13 ([#149](https://github.com/AntelopeJS/interface-core/pull/149))
- **deps:** Update antelopejs packages ([#150](https://github.com/AntelopeJS/interface-core/pull/150))
- **deps:** Update antelopejs packages ([#151](https://github.com/AntelopeJS/interface-core/pull/151))

### ❤️ Contributors

- Antony Rizzitelli

## v0.5.5

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.5.4...v0.5.5)

### 📖 Documentation

- **skills:** Teach the module lifecycle events in core-interface ([#135](https://github.com/AntelopeJS/interface-core/pull/135))

### 📦 Build

- Bump tooling-configs to 0.10.7 and pnpm to 10.34.9 ([#115](https://github.com/AntelopeJS/interface-core/pull/115))
- **ci:** Sync tooling-configs 0.10.12 ([#122](https://github.com/AntelopeJS/interface-core/pull/122))
- **deps:** Update tooling-configs to 0.10.14 ([#125](https://github.com/AntelopeJS/interface-core/pull/125))
- **deps:** Update tooling-configs to 0.10.15 ([#126](https://github.com/AntelopeJS/interface-core/pull/126))

### 🏡 Chore

- **deps:** Update antelopejs tooling configs ([#113](https://github.com/AntelopeJS/interface-core/pull/113))
- **deps:** Update antelopejs tooling configs ([#116](https://github.com/AntelopeJS/interface-core/pull/116))
- **deps:** Update dependency oxlint-tsgolint to v7.0.2008 ([#117](https://github.com/AntelopeJS/interface-core/pull/117))
- **deps:** Update dependency rimraf to v6.1.4 ([#118](https://github.com/AntelopeJS/interface-core/pull/118))
- **deps:** Update dependency @antelopejs/core to ~1.24.0 ([#119](https://github.com/AntelopeJS/interface-core/pull/119))
- **deps:** Update dependency @antelopejs/core to v1.24.9 ([#120](https://github.com/AntelopeJS/interface-core/pull/120))
- **deps:** Update dependency @types/chai to v5 ([#124](https://github.com/AntelopeJS/interface-core/pull/124))
- **deps:** Update dependency @antelopejs/core to v1.24.12 ([#127](https://github.com/AntelopeJS/interface-core/pull/127))
- **deps:** Update dependency @antelopejs/tooling-configs to v0.10.16 ([#128](https://github.com/AntelopeJS/interface-core/pull/128))
- **deps:** Update non-major dependencies ([#123](https://github.com/AntelopeJS/interface-core/pull/123))
- **deps:** Update dependency @antelopejs/core to ~1.25.0 ([#130](https://github.com/AntelopeJS/interface-core/pull/130))
- **deps:** Update tooling-configs to 0.10.18 ([#131](https://github.com/AntelopeJS/interface-core/pull/131))
- **deps:** Update dependency chai to v6 ([#132](https://github.com/AntelopeJS/interface-core/pull/132))
- **deps:** Update dependency mocha to v12 ([#133](https://github.com/AntelopeJS/interface-core/pull/133))
- **deps:** Update dependency release-it to v21 ([#134](https://github.com/AntelopeJS/interface-core/pull/134))
- **deps:** Update dependency @antelopejs/tooling-configs to v0.10.19 ([#129](https://github.com/AntelopeJS/interface-core/pull/129))
- **deps:** Update dependency @antelopejs/core to v1.25.2 ([#136](https://github.com/AntelopeJS/interface-core/pull/136))
- **deps:** Update dependency @antelopejs/core to v1.25.3 ([#137](https://github.com/AntelopeJS/interface-core/pull/137))
- **deps:** Update antelopejs tooling configs ([#138](https://github.com/AntelopeJS/interface-core/pull/138))
- **deps:** Update dependency @antelopejs/tooling-configs to v0.10.22 ([#139](https://github.com/AntelopeJS/interface-core/pull/139))
- **deps:** Update dependency @antelopejs/core to v1.25.4 ([#140](https://github.com/AntelopeJS/interface-core/pull/140))
- **deps:** Update dependency @antelopejs/core to v1.25.5 ([#142](https://github.com/AntelopeJS/interface-core/pull/142))
- **deps:** Update dependency @antelopejs/tooling-configs to ~0.11.0 ([#141](https://github.com/AntelopeJS/interface-core/pull/141))
- **deps:** Update antelopejs tooling configs to ~0.11.8 ([#144](https://github.com/AntelopeJS/interface-core/pull/144))
- **deps:** Update dependency @antelopejs/core to ~1.26.0 ([#145](https://github.com/AntelopeJS/interface-core/pull/145))

### ❤️ Contributors

- Antony Rizzitelli

## v0.5.4

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.5.3...v0.5.4)

### 🚀 Enhancements

- Add brand guards for the package errors and Logging.Channel ([#114](https://github.com/AntelopeJS/interface-core/pull/114))

### ❤️ Contributors

- Antony Rizzitelli

## v0.5.3

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.5.2...v0.5.3)

### 🩹 Fixes

- Look up interface connections by own key only ([#111](https://github.com/AntelopeJS/interface-core/pull/111))

### 🏡 Chore

- Adopt tooling-configs 0.10 and satisfy the comment rule ([#110](https://github.com/AntelopeJS/interface-core/pull/110))

### 🤖 CI

- Re-sync the AntelopeJS pack for the release app ([#108](https://github.com/AntelopeJS/interface-core/pull/108))
- Stop forwarding the retired RELEASE_GITHUB_TOKEN ([#109](https://github.com/AntelopeJS/interface-core/pull/109))

### ❤️ Contributors

- Antony Rizzitelli

## v0.5.2

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.5.1...v0.5.2)

### 🚀 Enhancements

- **modules:** Add HoldReloads and ReleaseReloads ([#105](https://github.com/AntelopeJS/interface-core/pull/105))

### 📖 Documentation

- **runtime:** Say RuntimeInfo.dev is true under ajs project run ([#94](https://github.com/AntelopeJS/interface-core/pull/94))

### 📦 Build

- **deps:** Move to tooling-configs 0.7.1 and cap @antelopejs ranges below the next minor ([#95](https://github.com/AntelopeJS/interface-core/pull/95))
- Move to @antelopejs/tooling-configs 0.8 and the three-tier CI ([#97](https://github.com/AntelopeJS/interface-core/pull/97))
- Bump tooling-configs to 0.8.7 and sync the merge queue CI ([#104](https://github.com/AntelopeJS/interface-core/pull/104))

### 🏡 Chore

- Promote next to main ([#100](https://github.com/AntelopeJS/interface-core/pull/100))
- Promote next to main ([#102](https://github.com/AntelopeJS/interface-core/pull/102))

### ✅ Tests

- Size the setup-overrides timeout for building a TypeScript program under load ([#106](https://github.com/AntelopeJS/interface-core/pull/106))

### 🤖 CI

- Run the checks and tests on Windows ([#93](https://github.com/AntelopeJS/interface-core/pull/93))

### ❤️ Contributors

- Antony Rizzitelli

## v0.5.1

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.5.0...v0.5.1)

### 🩹 Fixes

- **config:** Reject a test section returned from a test setup ([#92](https://github.com/AntelopeJS/interface-core/pull/92))

### ❤️ Contributors

- Antony Rizzitelli ([@Upd4ting](http://github.com/Upd4ting))

## v0.5.0

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.4.1...v0.5.0)

### 💅 Refactors

- Remove the proxy brand casts and the untyped copy load ([#89](https://github.com/AntelopeJS/interface-core/pull/89))
- ⚠️  Type GetMetadata over prototypes and AsyncProxy from its function ([#91](https://github.com/AntelopeJS/interface-core/pull/91))

### 📖 Documentation

- **skills:** Describe InterfaceToImpl and interface-typed declarations ([#87](https://github.com/AntelopeJS/interface-core/pull/87))
- **readme:** Adopt the AntelopeJS framework README style ([#88](https://github.com/AntelopeJS/interface-core/pull/88))

### 📦 Build

- **deps:** Bump @antelopejs/tooling-configs to 0.5.1 ([#86](https://github.com/AntelopeJS/interface-core/pull/86))

### ✅ Tests

- **implement-interface:** Let the other realm call ImplementInterface ([#90](https://github.com/AntelopeJS/interface-core/pull/90))

#### ⚠️ Breaking Changes

- ⚠️  Type GetMetadata over prototypes and AsyncProxy from its function ([#91](https://github.com/AntelopeJS/interface-core/pull/91))

### ❤️ Contributors

- Antony Rizzitelli ([@Upd4ting](http://github.com/Upd4ting))

## v0.4.1

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.4.0...v0.4.1)

### 🔥 Performance

- **build:** Skip the lib check in build, typecheck keeps it ([#82](https://github.com/AntelopeJS/interface-core/pull/82))

### 🩹 Fixes

- **proxies:** Type an untyped RegisteringProxy's id and arguments as unknown ([#83](https://github.com/AntelopeJS/interface-core/pull/83))

### 📖 Documentation

- **readme:** Link the package to AntelopeJS and AntelopeJS DMS ([258bb64](https://github.com/AntelopeJS/interface-core/commit/258bb64))
- **modules:** State that ReloadModule keeps the loaded definition ([#84](https://github.com/AntelopeJS/interface-core/pull/84))

### 📦 Build

- **deps:** Bump @antelopejs packages to the 2026-11-06 releases ([#81](https://github.com/AntelopeJS/interface-core/pull/81))
- **deps:** Bump @antelopejs/tooling-configs to 0.4.0 ([#85](https://github.com/AntelopeJS/interface-core/pull/85))

### 🏡 Chore

- **verify:** Remove seeded runs from the verification skill ([#78](https://github.com/AntelopeJS/interface-core/pull/78))
- **ci:** Remove the weekly mutation caller ([#79](https://github.com/AntelopeJS/interface-core/pull/79))

### 🤖 CI

- Call ci-node.yml@v1 ([#80](https://github.com/AntelopeJS/interface-core/pull/80))

### ❤️ Contributors

- Antony Rizzitelli ([@Upd4ting](http://github.com/Upd4ting))

## v0.4.0

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.3.2...v0.4.0)

### 🏡 Chore

- Land the cleanup campaign on main ([#77](https://github.com/AntelopeJS/interface-core/pull/77))

### ❤️ Contributors

- Antony Rizzitelli ([@Upd4ting](http://github.com/Upd4ting))

## v0.3.2

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.3.1...v0.3.2)

### 🩹 Fixes

- Restore the 0.3.0 behaviour for the 0.3.x line ([#74](https://github.com/AntelopeJS/interface-core/pull/74))

### ❤️ Contributors

- Antony Rizzitelli ([@Upd4ting](http://github.com/Upd4ting))

## v0.3.1

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.3.0...v0.3.1)

### 📖 Documentation

- **readme:** Use one Discord invite ([#59](https://github.com/AntelopeJS/interface-core/pull/59))
- **github:** Send questions and ideas to Discord ([#64](https://github.com/AntelopeJS/interface-core/pull/64))

### 📦 Build

- **deps:** Bump @antelopejs/tooling-configs to 0.2.17 ([#55](https://github.com/AntelopeJS/interface-core/pull/55))

### 🏡 Chore

- Land the cleanup campaign on main ([#73](https://github.com/AntelopeJS/interface-core/pull/73))

### ❤️ Contributors

- Antony Rizzitelli ([@Upd4ting](http://github.com/Upd4ting))

## v0.3.0

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.2.7...v0.3.0)

### 🚀 Enhancements

- **core:** ⚠️  Tighten the published contract ([#54](https://github.com/AntelopeJS/interface-core/pull/54))

### 💅 Refactors

- Clean the repo with the guardrail pack ([#52](https://github.com/AntelopeJS/interface-core/pull/52))
- Clear avoidable findings with pack 0.2.11 ([#53](https://github.com/AntelopeJS/interface-core/pull/53))

### ✅ Tests

- **skills:** Add eval cases for core-interface ([#48](https://github.com/AntelopeJS/interface-core/pull/48))

#### ⚠️ Breaking Changes

- **core:** ⚠️  Tighten the published contract ([#54](https://github.com/AntelopeJS/interface-core/pull/54))

### ❤️ Contributors

- Antony Rizzitelli ([@Upd4ting](http://github.com/Upd4ting))

## v0.2.7

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.2.6...v0.2.7)

### 🩹 Fixes

- **implement-interface:** Attach every handler or none, checked by a fast-check property ([#47](https://github.com/AntelopeJS/interface-core/pull/47))

### 🏡 Chore

- Adopt the guardrail pack from tooling-configs 0.2.0 ([#45](https://github.com/AntelopeJS/interface-core/pull/45))
- Configure Renovate with the shared preset ([#46](https://github.com/AntelopeJS/interface-core/pull/46))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.2.6

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.2.5...v0.2.6)

### 🚀 Enhancements

- **modules:** Announce when every module started and before they stop ([#44](https://github.com/AntelopeJS/interface-core/pull/44))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.2.5

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.2.4...v0.2.5)

### 🩹 Fixes

- **proxies:** Ownership follows the call chain, with no context wrappers ([#42](https://github.com/AntelopeJS/interface-core/pull/42))

### 📖 Documentation

- Improve task-based onboarding and contract guidance ([#39](https://github.com/AntelopeJS/interface-core/pull/39))
- Clarify learning paths and illustrate real outcomes ([#41](https://github.com/AntelopeJS/interface-core/pull/41))

### ❤️ Contributors

- Thomas ([@Thomasims](http://github.com/Thomasims))
- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.2.4

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.2.3...v0.2.4)

### 📖 Documentation

- Rewrite the README ([#36](https://github.com/AntelopeJS/interface-core/pull/36))
- Streamline agent guidance and preserve repository contracts ([#37](https://github.com/AntelopeJS/interface-core/pull/37))
- Document proxy leases and distinct module contracts ([#38](https://github.com/AntelopeJS/interface-core/pull/38))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.2.3

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.2.2...v0.2.3)

### 🩹 Fixes

- **proxies:** Require every interface function of a provider again ([#35](https://github.com/AntelopeJS/interface-core/pull/35))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.2.2

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.2.1...v0.2.2)

### 🩹 Fixes

- **proxies:** Let a provider leave out an interface function added after it ([#33](https://github.com/AntelopeJS/interface-core/pull/33))
- **proxies:** Pass classes across a proxy call unchanged ([#34](https://github.com/AntelopeJS/interface-core/pull/34))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.2.1

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.2.0...v0.2.1)

### 🚀 Enhancements

- **modules:** Declare module entries in antelope.config.ts from a running project ([#32](https://github.com/AntelopeJS/interface-core/pull/32))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.2.0

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.1.1...v0.2.0)

### 🚀 Enhancements

- **proxies:** ⚠️  Give each proxy one provider and its own state ([#30](https://github.com/AntelopeJS/interface-core/pull/30))

### ✅ Tests

- Use the public dms scope in the responsible-module fixture ([#28](https://github.com/AntelopeJS/interface-core/pull/28))

### 🤖 CI

- **release:** Release next from a dedicated branch and restore requireCommits ([#26](https://github.com/AntelopeJS/interface-core/pull/26))
- **release:** Reference the shared release workflows through v1 ([#27](https://github.com/AntelopeJS/interface-core/pull/27))

#### ⚠️ Breaking Changes

- **proxies:** ⚠️  Give each proxy one provider and its own state ([#30](https://github.com/AntelopeJS/interface-core/pull/30))

### ❤️ Contributors

- Thomas ([@Thomasims](http://github.com/Thomasims))
- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.1.1

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.1.0...v0.1.1)

### 🩹 Fixes

- **proxies:** Stop capping the registering proxy registry ([#25](https://github.com/AntelopeJS/interface-core/pull/25))

### 🏡 Chore

- Remove .git-blame-ignore-revs ([#24](https://github.com/AntelopeJS/interface-core/pull/24))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.1.0

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.0.14...v0.1.0)

### 🚀 Enhancements

- **config:** ⚠️ Publish config variables from a provide callback ([#23](https://github.com/AntelopeJS/interface-core/pull/23))

#### ⚠️ Breaking Changes

- **config:** ⚠️ Publish config variables from a provide callback ([#23](https://github.com/AntelopeJS/interface-core/pull/23))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.0.14

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.0.13...v0.0.14)

### 🚀 Enhancements

- **config:** Declare the config variables a module can publish ([#22](https://github.com/AntelopeJS/interface-core/pull/22))

### 🏡 Chore

- Align community files with the organization defaults ([#21](https://github.com/AntelopeJS/interface-core/pull/21))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.0.13

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.0.12...v0.0.13)

### 🩹 Fixes

- **ci:** Pass release arguments correctly ([#16](https://github.com/AntelopeJS/interface-core/pull/16))
- **modules:** Run a module teardown before invalidating its context ([#20](https://github.com/AntelopeJS/interface-core/pull/20))

### 🏡 Chore

- Replace Biome with oxlint, oxfmt and Knip ([#17](https://github.com/AntelopeJS/interface-core/pull/17))

### ✅ Tests

- Migrate CMS module fixtures to DMS ([#19](https://github.com/AntelopeJS/interface-core/pull/19))

### 🤖 CI

- Automate secure npm releases ([#13](https://github.com/AntelopeJS/interface-core/pull/13))
- Use Node 24 action runtimes ([#14](https://github.com/AntelopeJS/interface-core/pull/14))
- Authenticate protected release pushes ([#15](https://github.com/AntelopeJS/interface-core/pull/15))
- Use shared npm release workflow ([#18](https://github.com/AntelopeJS/interface-core/pull/18))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>
- Thomas ([@Thomasims](http://github.com/Thomasims))

## v0.0.12

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.0.11...v0.0.12)

### 🩹 Fixes

- **runtime:** Export core interface declarations ([#11](https://github.com/AntelopeJS/interface-core/pull/11))

### ❤️ Contributors

- Antony Rizzitelli <upd4ting@gmail.com>

## v0.0.11

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.0.10...v0.0.11)

### 🩹 Fixes

- **runtime:** Preserve provider generation context ([#10](https://github.com/AntelopeJS/interface-core/pull/10))

### ❤️ Contributors

- Antony Rizzitelli <upd4ting@gmail.com>

## v0.0.10

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.0.9...v0.0.10)

### 🩹 Fixes

- **runtime:** Make proxy routing cross-copy safe ([#9](https://github.com/AntelopeJS/interface-core/pull/9))

### ❤️ Contributors

- Antony Rizzitelli <upd4ting@gmail.com>

## v0.0.9

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.0.8...v0.0.9)

### 🔥 Performance

- **proxies:** Avoid stack capture with explicit ownership ([#8](https://github.com/AntelopeJS/interface-core/pull/8))

### ❤️ Contributors

- Antony Rizzitelli <upd4ting@gmail.com>

## v0.0.8

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.0.7...v0.0.8)

### 🚀 Enhancements

- **errors:** Export typed MissingProviderError for proxy calls without a provider ([#7](https://github.com/AntelopeJS/interface-core/pull/7))

### ❤️ Contributors

- Fabrice Cst <fabrice@altab.be>

## v0.0.7

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.0.6...v0.0.7)

### 🚀 Enhancements

- **skills:** Ship a consumer skill with the package ([#5](https://github.com/AntelopeJS/interface-core/pull/5))

### ❤️ Contributors

- Antony Rizzitelli <upd4ting@gmail.com>

## v0.0.6

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.0.5...v0.0.6)

### 🩹 Fixes

- **proxies:** Convert sync throws in AsyncProxy.call to rejections ([#4](https://github.com/AntelopeJS/interface-core/pull/4))

### ❤️ Contributors

- Antony Rizzitelli <upd4ting@gmail.com>

## v0.0.5

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.0.4...v0.0.5)

### 🚀 Enhancements

- **runtime:** Add GetRuntimeInfo and RegisterDevServer interface functions ([#3](https://github.com/AntelopeJS/interface-core/pull/3))

### 📖 Documentation

- Document reloadCommand on local module sources ([f166726](https://github.com/AntelopeJS/interface-core/commit/f166726))

### 🏡 Chore

- Remove unused RegisterFunction type alias ([81b3e51](https://github.com/AntelopeJS/interface-core/commit/81b3e51))

### ❤️ Contributors

- Antony Rizzitelli <upd4ting@gmail.com>
- Thomasims <thomasims3@hotmail.fr>

## v0.0.4

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.0.3...v0.0.4)

### 🩹 Fixes

- Credit outermost implementor as responsible module ([#2](https://github.com/AntelopeJS/interface-core/pull/2))

### ❤️ Contributors

- Thomas ([@Thomasims](http://github.com/Thomasims))

## v0.0.3

[compare changes](https://github.com/AntelopeJS/interface-core/compare/v0.0.2...v0.0.3)

### 🩹 Fixes

- Make findResponsibleFile robust to HMR edge cases ([2bfe8da](https://github.com/AntelopeJS/interface-core/commit/2bfe8da))

### 📖 Documentation

- Rewrite documentation for production readiness ([73ef441](https://github.com/AntelopeJS/interface-core/commit/73ef441))

### 🏡 Chore

- Changelog ([b4f9bab](https://github.com/AntelopeJS/interface-core/commit/b4f9bab))
- Stage changelog during release process ([b105a87](https://github.com/AntelopeJS/interface-core/commit/b105a87))
- Update package.json and release config ([5c1b9eb](https://github.com/AntelopeJS/interface-core/commit/5c1b9eb))
- Update dependencies ([0941b3c](https://github.com/AntelopeJS/interface-core/commit/0941b3c))

### 🤖 CI

- Add test step to CI workflow ([2836eb5](https://github.com/AntelopeJS/interface-core/commit/2836eb5))

### ❤️ Contributors

- Antony Rizzitelli <upd4ting@gmail.com>

## v0.0.2

### 🏡 Chore

- Initial commit ([3fa476d](https://github.com/AntelopeJS/interface-core/commit/3fa476d))

### ❤️ Contributors

- Antony Rizzitelli <upd4ting@gmail.com>
