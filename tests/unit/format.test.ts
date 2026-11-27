import { describe, expect, it } from 'vitest';
import { displayUnit, formatCompact, scaled } from '../../src/utils/format';
import { csvField, toCsv } from '../../src/utils/export';
import { divergingSlice, PALETTE, rampSlice } from '../../src/utils/palette';

describe('units and formatting', () => {
  it('scales published units to base units for display only', () => {
    expect(scaled(4689512, '1000 ha')).toBe(4689512000);
    expect(scaled(663.3, 'million No')).toBeCloseTo(663300000);
    expect(displayUnit('kt').unitKey).toBe('t_co2eq');
    expect(displayUnit('unknown unit').factor).toBe(1);
  });
  it('formats with locale-appropriate separators', () => {
    expect(formatCompact(3133222740, 'en-GB')).toMatch(/3\.13 billion/);
    expect(formatCompact(3133222740, 'fr-FR')).toMatch(/3,13 milliards/);
    expect(formatCompact(12.345, 'fr-FR')).toBe('12,35'); // four significant digits
    expect(formatCompact(0.12345, 'en-GB')).toBe('0.123');
  });
});

describe('CSV export', () => {
  it('escapes quotes, separators and newlines', () => {
    expect(csvField('Côte d\'Ivoire')).toBe("Côte d'Ivoire");
    expect(csvField('China, mainland')).toBe('"China, mainland"');
    expect(csvField('a"b')).toBe('"a""b"');
    expect(toCsv([[1, null, 'x\ny']])).toBe('1,,"x\ny"');
  });
  it('neutralises spreadsheet formula injection but keeps negative numbers', () => {
    expect(csvField('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvField('-12.5')).toBe('-12.5');
    expect(csvField(-3)).toBe('-3');
  });
});

describe('palette', () => {
  it('sequential slices keep both ends and order', () => {
    const r = rampSlice(PALETTE.light.seq, 4);
    expect(r[0]).toBe(PALETTE.light.seq[0]);
    expect(r[3]).toBe(PALETTE.light.seq[6]);
  });
  it('diverging slices keep the neutral midpoint central', () => {
    const d = divergingSlice(PALETTE.light.div, 2, 2);
    expect(d).toHaveLength(5);
    expect(d[2]).toBe(PALETTE.light.div[3]);
  });
});
