import { describe, expect, it } from 'vitest'
import { FileError } from '../../src/core/file-error.ts'
import { decodeText } from '../../src/files/text.ts'

describe('decodeText', () => {
  it('reads accents and removes the byte order mark', () => {
    expect(decodeText(new TextEncoder().encode('\u{FEFF}Caffè €'))).toBe('Caffè €')
  })

  it('refuses text in another encoding instead of changing its letters', () => {
    const latin1 = Uint8Array.of(0x43, 0x61, 0x66, 0x66, 0xe8)
    expect(() => decodeText(latin1)).toThrow(FileError)
  })
})
