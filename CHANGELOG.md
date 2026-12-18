# Changelog

This library adheres to [Semantic Versioning](https://semver.org/) and
[Keep a CHANGELOG](https://keepachangelog.com/en/1.0.0/).

## 1.0.0

- Unwrap hard-wrapped lines with a markdown parser, so code blocks, tables, HTML
  and hard line breaks are no longer joined onto one line.
- Keep sections and intro text in the order they appear in the changelog in
  `contents`, instead of re-sorting them.
- Convert the package to TypeScript and ship type definitions.
- Require Node 22 or newer.
- Keep a floating `v1` major tag pointed at the latest 1.x release, so
  `alleyinteractive/action-changelog-extractor@v1` picks up every 1.x release.
- Fix importing the package: it resolved to the action bundle instead of
  exporting `parseChangelog`.

## 0.4.1

- Parse date version headings (`## 2026-10-16`) and bracketed Keep a Changelog
  headings (`## [1.0.0] - 2026-10-16`).

## 0.4.0

- Change default output to JSON format for CLI tool.
- Moved the current dump format to `--format dump`.
- Added `--format text` option for plain text output.

## 0.3.0

- Unwrap text in the changelog file for better readability.

## 0.1.0

- Initial testing release.
