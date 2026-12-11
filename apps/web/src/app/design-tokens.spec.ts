import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The @theme block in globals.css is the single source of truth for color.
 * Component code consumes semantic utilities (bg-primary, text-muted, ...),
 * so remapping the palette belongs here, asserted token by token.
 */
const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');

function token(name: string): string | undefined {
  const match = new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`).exec(css);
  return match?.[1]?.toLowerCase();
}

describe('design tokens (forest/sand/earth/sage palette)', () => {
  it('maps surfaces and neutrals to sand and ink', () => {
    expect(token('--color-bg')).toBe('#f7f4ec');
    expect(token('--color-surface')).toBe('#f2e5c8');
    expect(token('--color-border')).toBe('#d8d3c8');
    expect(token('--color-default')).toBe('#d8d3c8');
    expect(token('--color-text')).toBe('#1f2419');
    expect(token('--color-muted')).toBe('#8a847a');
  });

  it('maps primary actions to earth with sand-light text', () => {
    expect(token('--color-primary')).toBe('#6b4c42');
    expect(token('--color-primary-strong')).toBe('#593e35');
    expect(token('--color-on-primary')).toBe('#f7f4ec');
    expect(token('--color-accent')).toBe('#9bb287');
  });

  it('exposes the forest, sand, earth and sage brand tokens', () => {
    expect(token('--color-forest')).toBe('#2e3a1c');
    expect(token('--color-forest-hex')).toBe('#364421');
    expect(token('--color-forest-dark')).toBe('#283318');
    expect(token('--color-sand')).toBe('#f2e5c8');
    expect(token('--color-sand-light')).toBe('#f7f4ec');
    expect(token('--color-earth')).toBe('#6b4c42');
    expect(token('--color-earth-hover')).toBe('#593e35');
    expect(token('--color-sage')).toBe('#9bb287');
    expect(token('--color-sage-hover')).toBe('#89a174');
    expect(token('--color-sage-ink')).toBe('#1e2912');
  });

  it('keeps the red-to-green map scale unchanged', () => {
    expect(token('--map-scale-1')).toBe('#b3261e');
    expect(token('--map-scale-2')).toBe('#d9772b');
    expect(token('--map-scale-3')).toBe('#e0b93f');
    expect(token('--map-scale-4')).toBe('#8cb05a');
    expect(token('--map-scale-5')).toBe('#2f6b4f');
  });
});
