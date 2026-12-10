# Contributing

- For local setup and packaging, see the [build guide](docs/Build_Guide.md).
- For translations, use the [translation guide](docs/Translation.md).
- For module changes, start with the [NEXUS v2 module guide](docs/Modules/README.md).

Keep pull requests scoped and update the documentation alongside any
user-facing changes. For changes to wallet code, run `npm run build` and the
relevant tests; `npm run test:security` runs the security and regression suite.
For documentation changes, check repository-relative links and heading anchors
in GitHub, and preview any changed Mermaid diagrams.

Use the [bug report template](.github/ISSUE_TEMPLATE/bug_report.md) for issues.
Include the wallet version, Core version, operating system, and steps to
reproduce the behavior. Redact credentials, recovery phrases, and personal
information from logs or screenshots.
