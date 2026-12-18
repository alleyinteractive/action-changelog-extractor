import { describe, expectTypeOf, test } from 'vitest'
import { parseChangelog, type ChangelogVersion } from '../src/parser.js'

describe('parseChangelog types', () => {
  test('returns an array of versions', () => {
    expectTypeOf(parseChangelog('')).toEqualTypeOf<ChangelogVersion[]>()
  })

  test('accepts an optional string or null version', () => {
    expectTypeOf(parseChangelog)
      .parameter(1)
      .toEqualTypeOf<string | null | undefined>()

    // @ts-expect-error The version must be a string.
    parseChangelog('', 1)
  })

  test('describes each version', () => {
    expectTypeOf<ChangelogVersion>().toEqualTypeOf<{
      name: string
      sections: Record<string, string>
      contents: string
    }>()
  })
})
