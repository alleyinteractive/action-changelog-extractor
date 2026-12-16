import { fromMarkdown } from 'mdast-util-from-markdown'
import { gfmFromMarkdown } from 'mdast-util-gfm'
import { gfm } from 'micromark-extension-gfm'

/**
 * Join hard-wrapped lines back into flowing paragraphs. Only soft line breaks
 * in text are joined; code, tables, HTML and hard line breaks are kept as-is.
 *
 * @param {string} text - The markdown content to unwrap
 * @returns {string} The unwrapped markdown
 */
function unwrapText(text) {
  const tree = fromMarkdown(text, {
    extensions: [gfm()],
    mdastExtensions: [gfmFromMarkdown()]
  })

  const softBreaks = []
  const collect = (node) => {
    if (node.type === 'text') {
      for (
        let i = node.position.start.offset;
        i < node.position.end.offset;
        i++
      ) {
        if (text[i] === '\n') softBreaks.push(i)
      }
    } else {
      node.children?.forEach(collect)
    }
  }
  collect(tree)

  let result = ''
  let last = 0
  for (const at of softBreaks) {
    // The next line's indentation and blockquote markers can fall outside the text node.
    const prefix = text.slice(at + 1).match(/^[ \t>]*/)[0]
    result += text.slice(last, at).replace(/[ \t]*\r?$/, '') + ' '
    last = at + 1 + prefix.length
  }

  return result + text.slice(last)
}

/**
 * Parse a Keep a Changelog formatted changelog file.
 *
 * @param {string} changelogContent - The raw markdown content of the changelog
 * @param {string|null} version - Specific version to extract (e.g., "v1.14.0" or "1.14.0"), or null/undefined for all versions
 * @returns {Array<{name: string, sections: Object, contents: string}>} Array of version objects
 */
export function parseChangelog(changelogContent, version = null) {
  const versions = []
  const lines = changelogContent.split('\n')

  let currentVersion = null
  let currentSection = null
  let currentSectionContent = []
  let generalContent = [] // Content without section headers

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
