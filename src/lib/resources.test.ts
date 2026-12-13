import { describe, expect, it } from 'vitest';
import { RESOURCE_CATEGORIES } from './analysis';
import type { ResourceCategory } from './analysis';
import { matchResources, RESOURCE_DIRECTORY } from './resources';

function numbers(
  categories: ResourceCategory[],
  urgency: Parameters<typeof matchResources>[1],
): string[] {
  return matchResources(categories, urgency).map((contact) => contact.number);
}

describe('RESOURCE_DIRECTORY', () => {
  it('contains the twelve verified helplines', () => {
    expect(RESOURCE_DIRECTORY.map((contact) => contact.number)).toEqual([
      '112',
      '100',
      '101',
      '108',
      '102',
      '1078',
      '1098',
      '181',
      '1091',
      '14567',
      '14416',
      '1930',
    ]);
  });

  it('has unique ids and tel-safe numbers', () => {
    const ids = RESOURCE_DIRECTORY.map((contact) => contact.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const contact of RESOURCE_DIRECTORY) {
      expect(contact.number).toMatch(/^[0-9]+$/);
    }
  });

  it('has a bilingual name and when-to-call for every entry', () => {
    for (const contact of RESOURCE_DIRECTORY) {
      expect(contact.name.en.length).toBeGreaterThan(0);
      expect(contact.name.hi.length).toBeGreaterThan(0);
      expect(contact.whenToCall.en.length).toBeGreaterThan(0);
      expect(contact.whenToCall.hi.length).toBeGreaterThan(0);
      expect(contact.source).toContain('india.gov.in');
    }
  });

  it('only uses categories from the shared contract', () => {
    for (const contact of RESOURCE_DIRECTORY) {
      expect(contact.categories.length).toBeGreaterThan(0);
      for (const category of contact.categories) {
        expect(RESOURCE_CATEGORIES).toContain(category);
      }
    }
  });

  it('covers every category with at least one contact', () => {
    for (const category of RESOURCE_CATEGORIES) {
      const covered = RESOURCE_DIRECTORY.some((contact) =>
        contact.categories.includes(category),
      );
      expect(covered).toBe(true);
    }
  });
});

describe('matchResources', () => {
  it('matches contacts for a single category', () => {
    expect(numbers(['cyber-fraud'], 'low')).toEqual(['1930']);
    expect(numbers(['mental-health'], 'medium')).toEqual(['14416']);
    expect(numbers(['child'], 'medium')).toEqual(['1098']);
  });

  it('orders contacts by the category order given', () => {
    expect(numbers(['elderly', 'women'], 'low')).toEqual([
      '14567',
      '181',
      '1091',
    ]);
    expect(numbers(['women', 'elderly'], 'low')).toEqual([
      '181',
      '1091',
      '14567',
    ]);
  });

  it('dedupes contacts that match several categories', () => {
    const result = numbers(['women', 'police'], 'medium');
    expect(result).toEqual(['181', '1091', '112', '100']);
    expect(new Set(result).size).toBe(result.length);
  });

  it('puts 112 first for critical urgency even when categories omit it', () => {
    expect(numbers(['child'], 'critical')).toEqual(['112', '1098']);
    expect(numbers([], 'critical')).toEqual(['112']);
  });

  it('puts 112 first for high urgency', () => {
    expect(numbers(['disaster', 'ambulance'], 'high')).toEqual([
      '112',
      '1078',
      '108',
      '102',
    ]);
  });

  it('puts 112 first when the emergency category is requested', () => {
    expect(numbers(['emergency', 'fire'], 'low')).toEqual(['112', '101']);
  });

  it('does not force 112 for medium or low urgency without a match', () => {
    expect(numbers(['elderly'], 'medium')).toEqual(['14567']);
    expect(numbers(['cyber-fraud'], 'low')).toEqual(['1930']);
  });

  it('falls back to 112 for empty categories', () => {
    expect(numbers([], 'low')).toEqual(['112']);
    expect(numbers([], 'medium')).toEqual(['112']);
  });

  it('falls back to 112 for unknown categories', () => {
    const unknown = ['space-rescue'] as unknown as ResourceCategory[];
    expect(numbers(unknown, 'low')).toEqual(['112']);
  });
});
