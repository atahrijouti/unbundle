# 0011 — Tests as spec

Replaces 0002's `spec/`, its rule IDs, and its rule that every change updates the spec. Replaces 0006's throwaway sites for cases the sample site doesn't cover. 0002's `CONTEXT.md` stays.

## Why

- `spec/` keeps drifting from the code. Keeping every rule exactly true to it costs more than it gives, and a stale rule doesn't announce itself.
- Tests can't go stale silently: when the code changes, they fail. Kept next to the code they cover, their names say what that code does, so they can be the spec.
- `TODO.md` had grown around the spec: its items named spec rules, it looked far ahead, and its grouping made every change carry too much in mind. Writing tests one at a time and fixing one thing at a time keeps what the code does in view instead.
- Checking cases on throwaway sites in `scratch/` sent every change off to work nobody asked for, and the case was gone afterwards. A fixture in the repo keeps it checked.

## Shape

- `spec/` is removed. Tests, next to the code they cover, are the spec; there are none yet.
- `TODO.md` is emptied.
- `proposals/` holds backlog ideas fleshed out, one file each, kept until there's time to build them. Writing one is no longer the first step of a change.
- Each fact in the docs lives in one place. `AGENTS.md` becomes a map that points to `CONTRIBUTING.md`, plus the rules only agents follow: format and check after any change, and throwaway files in `scratch/`. `README.md` says what unbundle is, in place of `AGENTS.md` and `CONTEXT.md`. Weighing a change against `PRINCIPLES.md` is stated in `CONTRIBUTING.md` only.
- Installing moves from `CONTRIBUTING.md` to `README.md`: it's for sites that use unbundle, not for working on it.
- Features go in the sample site, edge cases in fixtures next to the tests that use them. Throwaway sites are no longer part of checking a change.
- "Changing unbundle" in `CONTRIBUTING.md` describes proposals, records, pull requests and tests instead of listing steps to follow.
- Records before this one name spec rules, such as `errors/page/checks`, and `TODO.md` items that no longer exist; they still say which behavior a change touched.

## Breaking changes

None for sites.
