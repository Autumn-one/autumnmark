# AutumnMark Contributing Guide

Thank you very much for your interest in contributing to AutumnMark. Before submitting your contribution, please take a moment to read the following guidelines.

## Licensing

AutumnMark contributions are licensed under the [Elastic License 2.0](../LICENSE). Keep the [upstream notices](../NOTICE) and any licenses that accompany third-party code and assets.

## Philosophy

Our philosophy is to keep things clean, clear, and minimal.

AutumnMark is constantly evolving, and we want these improvements to stay aligned with this philosophy. For example, the sidebar and tabs provide useful functionality without distracting users, while keeping the default interface clean and minimal. In the future, we hope to expand AutumnMark's capabilities through a plugin system.

## The One Rule

**You must understand the code you submit.** If you cannot explain what your changes do and how they interact with the rest of the system, your PR will be closed.

Using AI to write code is fine. Submitting AI-generated code that you do not understand is not.

If you use an agent, follow this guide and any package-specific instructions that apply to the files you change.

## Issue and PR Guidelines

Before opening an Issue or PR, please search for similar Issues and PRs first. Always follow the [Issue template](https://github.com/Autumn-one/autumnmark/tree/develop/.github/ISSUE_TEMPLATE/) and [PR template](https://github.com/Autumn-one/autumnmark/blob/develop/.github/PULL_REQUEST_TEMPLATE.md) when submitting them.

Issues and PRs should follow the single-purpose principle: **one Issue should address one problem, and one PR should fix one issue or a set of closely related changes.** Do not submit multiple unrelated problems in a single Issue or multiple unrelated fixes in a single PR.

Issues and PRs that do not follow these requirements may be closed without further review.

All PRs must provide a detailed description of the problem and demonstrate the issue or the changes with screen recordings and/or screenshots.

When submitting a PR, please keep the following in mind:

- Submit PRs directly to the `develop` branch.
- Reference the related Issue in the PR description.
- Follow our [Commenting Guidelines](https://github.com/Autumn-one/autumnmark/blob/develop/.github/COMMENTING-GUIDELINES.md).
- Ensure all tests pass.
- Run `pnpm run lint` to lint your PR.
- All PRs must pass **CI** before they can be merged. If CI fails, please try to resolve the issue. If you need help, feel free to ask.

If you are adding a new feature:

- Open a feature request Issue first.
- Explain why you want to add the feature, and confirm the final solution with AutumnMark maintainers before submitting a PR.

If you are fixing a bug:

- If you are fixing a specific Issue, include `fix: #<issue number> <short message>` in the PR title. For example: `fix: #3899 update entities encoding/decoding`.
- Provide a detailed description of the cause of the bug in the PR and/or reference the related Issue.

## Where Should I Start?

A good way to get started is to look for Issues labeled `bug`, `help wanted`, or `feature request` in the [Issue tracker](https://github.com/Autumn-one/autumnmark/issues). Issues labeled `good first issue` are especially suitable for newcomers.

For larger Issues, please discuss the proposed solution first. Once the final solution has been approved by AutumnMark maintainers, you can submit or start working on a PR. For smaller changes, you can open a PR directly.

There are also other ways you can help AutumnMark:

- Improve the documentation
- Translate AutumnMark (currently unavailable)
- Design icons and logos
- Improve the UI
- Write tests for AutumnMark
- Share your thoughts! We want to hear about features you think AutumnMark is missing, bugs you find, and why you ❤️ AutumnMark.

## Developer Documentation

For more details, please [visit the developer documentation](https://github.com/Autumn-one/autumnmark/tree/develop/packages/website/content/docs/dev).
