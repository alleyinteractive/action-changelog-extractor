import { fromMarkdown } from 'mdast-util-from-markdown'
import { gfmFromMarkdown } from 'mdast-util-gfm'
import { gfm } from 'micromark-extension-gfm'
import type { Nodes } from 'mdast'

/**
 * One version's entry from a changelog.
 */
export interface ChangelogVersion {
  /** Version without a `v` prefix, e.g. `1.14.0`, or a date heading such as `2026-10-16`. */
  name: string
  /** Section content keyed by lowercased heading; text before any heading is under `general`. */
  sections: Record<string, string>
  /** The version's full markdown body, sections in source order. */
  contents: string
}

/**
 * Join hard-wrapped lines back into flowing paragraphs. Only soft line breaks
 * in text are joined; code, tables, HTML and hard line breaks are kept as-is.
 */
function unwrapText(text: string): string {
  const tree = fromMarkdown(text, {
    extensions: [gfm()],
    mdastExtensions: [gfmFromMarkdown()]
  })

  const softBreaks: number[] = []
  const collect = (node: Nodes): void => {
    if (node.type === 'text') {
      const start = node.position?.start.offset ?? 0
      const end = node.position?.end.offset ?? 0
      for (let i = start; i < end; i++) {
        if (text[i] === '\n') softBreaks.push(i)
      }
    } else if ('children' in node) {
      node.children.forEach(collect)
    }
  }
  collect(tree)

  let result = ''
  let last = 0
  for (const at of softBreaks) {
    // The next line's indentation and blockquote markers can fall outside the text node.
    const prefix = /^[ \t>]*/.exec(text.slice(at + 1))?.[0] ?? ''
    result += text.slice(last, at).replace(/[ \t]*\r?$/, '') + ' '
    last = at + 1 + prefix.length
  }

  return result + text.slice(last)
}

/**
 * Parse a Keep a Changelog formatted changelog file.
 *
 * @param changelogContent - The raw markdown content of the changelog
 * @param version - Version to extract (e.g. "v1.14.0" or "1.14.0"); omit for all versions
 */
export function parseChangelog(
  changelogContent: string,
  version: string | null = null
): ChangelogVersion[] {
  const versions: ChangelogVersion[] = []
  const lines = changelogContent.split('\n')

  let currentVersion: ChangelogVersion | null = null
  let currentSection: string | null = null
  let currentSectionContent: string[] = []
  let generalContent: string[] = [] // Content without section headers

  // Regex to match version headers: ## v1.14.0, ## [1.14.0] - 2024-04-29, or ## 2024-04-29
  const versionRegex =
    /^##\s+\[?v?(\d+\.\d+\.\d+(?:-[^\s\]]+)?|\d{4}-\d{2}-\d{2})\]?\s*(?:-\s*(.*))?$/
  // Regex to match section headers: ### Added, ### Changed, etc.
  const sectionRegex = /^###\s+(.+)$/

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]

    // Check for version header
    const versionMatch = line.match(versionRegex)
    if (versionMatch) {
      // Save previous version if exists
      if (currentVersion) {
        saveCurrentSection()
        saveGeneralContent()
        versions.push(currentVersion)
      }

      // Start new version
      currentVersion = {
        name: versionMatch[1], // Version without 'v' prefix
        sections: {},
        contents: ''
      }
      currentSection = null
      currentSectionContent = []
      generalContent = []
      continue
    }

    // Check for section header
    const sectionMatch = line.match(sectionRegex)
    if (sectionMatch && currentVersion) {
      // If we have general content, save it before starting a new section
      if (generalContent.length > 0) {
        saveGeneralContent()
      }

      // Save previous section if exists
      saveCurrentSection()

      // Start new section
      currentSection = sectionMatch[1].toLowerCase()
      currentSectionContent = []
      continue
    }

    // Add content to current section or general content
    if (currentVersion) {
      if (currentSection) {
        currentSectionContent.push(line)
      } else {
        // Content without a section header goes to general
        generalContent.push(line)
      }
    }
  }

  // Save final version and section
  if (currentVersion) {
    saveCurrentSection()
    saveGeneralContent()
    versions.push(currentVersion)
  }

  // Helper function to save the current section
  function saveCurrentSection() {
    if (currentVersion && currentSection && currentSectionContent.length > 0) {
      // Trim empty lines from start and end
      while (
        currentSectionContent.length > 0 &&
        currentSectionContent[0].trim() === ''
      ) {
        currentSectionContent.shift()
      }
      while (
        currentSectionContent.length > 0 &&
        currentSectionContent[currentSectionContent.length - 1].trim() === ''
      ) {
        currentSectionContent.pop()
      }

      const content = currentSectionContent.join('\n')
      if (content.trim()) {
        // Unwrap any text that has been hard-wrapped across lines
        const unwrappedContent = unwrapText(content)
        currentVersion.sections[currentSection] = unwrappedContent
      }
    }
  }

  // Helper function to save general content (content without section headers)
  function saveGeneralContent() {
    if (currentVersion && generalContent.length > 0) {
      // Trim empty lines from start and end
      let trimmedContent = [...generalContent]
      while (trimmedContent.length > 0 && trimmedContent[0].trim() === '') {
        trimmedContent.shift()
      }
      while (
        trimmedContent.length > 0 &&
        trimmedContent[trimmedContent.length - 1].trim() === ''
      ) {
        trimmedContent.pop()
      }

      const content = trimmedContent.join('\n')
      if (content.trim()) {
        // Unwrap any text that has been hard-wrapped across lines
        const unwrappedContent = unwrapText(content)
        currentVersion.sections['general'] = unwrappedContent
      }
      generalContent = []
    }
  }

  for (const ver of versions) {
    ver.contents = Object.entries(ver.sections)
      .map(([sectionName, sectionContent]) =>
        sectionName === 'general'
          ? sectionContent
          : `### ${sectionName.charAt(0).toUpperCase() + sectionName.slice(1)}\n\n${sectionContent}`
      )
      .join('\n\n')
  }

  // Filter by specific version if requested
  if (version) {
    const normalizedVersion = version.replace(/^v/, '') // Remove 'v' prefix if present
    const filtered = versions.filter((v) => v.name === normalizedVersion)
    return filtered
  }

  // Return all versions by default
  return versions
}
