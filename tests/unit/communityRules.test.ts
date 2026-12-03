import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  acceptCommunityRules,
  clearCommunityRulesConsent,
  COMMUNITY_RULES_CONTENT,
  COMMUNITY_RULES_STORAGE_KEY,
  COMMUNITY_RULES_VERSION,
  getCommunityRulesConsent,
  hasAcceptedCommunityRules,
} from '../../src/shared/data/communityRules';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe('communityRules data & consent helpers', () => {
  beforeEach(() => {
    const storage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage: storage });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('exports the expected version and storage key constants', () => {
    expect(COMMUNITY_RULES_VERSION).toBe('2026.1');
    expect(COMMUNITY_RULES_STORAGE_KEY).toBe('dreamerize_community_rules_consent');
  });

  it('provides complete bilingual (vi & en) content for both tabs with 4 numbered sections each', () => {
    for (const locale of ['vi', 'en'] as const) {
      const bundle = COMMUNITY_RULES_CONTENT[locale];
      expect(bundle.modalTitle.length).toBeGreaterThan(5);
      expect(bundle.checkboxLabel.length).toBeGreaterThan(10);
      expect(bundle.acceptAndEnterBtn.length).toBeGreaterThan(3);
      expect(bundle.closeBtn.length).toBeGreaterThan(1);
      expect(bundle.standardsFootnote.length).toBeGreaterThan(20);

      for (const tabKey of ['guidelines', 'terms'] as const) {
        const tab = bundle.tabs[tabKey];
        expect(tab.label.length).toBeGreaterThan(3);
        expect(tab.intro.length).toBeGreaterThan(10);
        expect(tab.items).toHaveLength(4);
        expect(tab.items.map((item) => item.number)).toEqual(['01', '02', '03', '04']);
        for (const item of tab.items) {
          expect(item.title.length).toBeGreaterThan(3);
          expect(item.summary.length).toBeGreaterThan(10);
          expect(item.points.length).toBeGreaterThanOrEqual(2);
        }
      }
    }
  });

  it('persists, reads, validates version, and clears consent cleanly', () => {
    expect(hasAcceptedCommunityRules()).toBe(false);
    expect(getCommunityRulesConsent()).toBeNull();

    const savedVi = acceptCommunityRules('vi');
    expect(savedVi.version).toBe(COMMUNITY_RULES_VERSION);
    expect(savedVi.accepted).toBe(true);
    expect(savedVi.locale).toBe('vi');
    expect(Number.isNaN(Date.parse(savedVi.acceptedAt))).toBe(false);

    expect(hasAcceptedCommunityRules()).toBe(true);
    expect(getCommunityRulesConsent()).toEqual(savedVi);

    const savedEn = acceptCommunityRules('en');
    expect(savedEn.locale).toBe('en');
    expect(getCommunityRulesConsent()?.locale).toBe('en');

    clearCommunityRulesConsent();
    expect(hasAcceptedCommunityRules()).toBe(false);
    expect(getCommunityRulesConsent()).toBeNull();
  });

  it('requires re-consent when stored version differs from COMMUNITY_RULES_VERSION', () => {
    (window as unknown as { localStorage: Storage }).localStorage.setItem(
      COMMUNITY_RULES_STORAGE_KEY,
      JSON.stringify({
        version: '2025.0',
        accepted: true,
        acceptedAt: '2025-01-01T00:00:00.000Z',
        locale: 'vi',
      })
    );

    expect(getCommunityRulesConsent()?.version).toBe('2025.0');
    expect(hasAcceptedCommunityRules()).toBe(false);
  });

  it('handles malformed JSON or invalid consent payloads safely', () => {
    const storage = (window as unknown as { localStorage: Storage }).localStorage;

    storage.setItem(COMMUNITY_RULES_STORAGE_KEY, '{not-valid-json');
    expect(getCommunityRulesConsent()).toBeNull();
    expect(hasAcceptedCommunityRules()).toBe(false);

    storage.setItem(
      COMMUNITY_RULES_STORAGE_KEY,
      JSON.stringify({ version: COMMUNITY_RULES_VERSION, accepted: false })
    );
    expect(getCommunityRulesConsent()).toBeNull();
    expect(hasAcceptedCommunityRules()).toBe(false);
  });

  it('is SSR-safe when window is undefined and resilient when localStorage throws', () => {
    vi.unstubAllGlobals();
    vi.stubGlobal('window', undefined);

    expect(hasAcceptedCommunityRules()).toBe(false);
    expect(getCommunityRulesConsent()).toBeNull();
    const ssrResult = acceptCommunityRules('vi');
    expect(ssrResult.version).toBe(COMMUNITY_RULES_VERSION);
    expect(() => clearCommunityRulesConsent()).not.toThrow();

    const throwingStorage: Storage = {
      length: 0,
      clear() {
        throw new Error('Blocked');
      },
      getItem() {
        throw new Error('SecurityError');
      },
      key() {
        return null;
      },
      removeItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('QuotaExceededError');
      },
    };
    vi.stubGlobal('window', { localStorage: throwingStorage });

    expect(hasAcceptedCommunityRules()).toBe(false);
    expect(getCommunityRulesConsent()).toBeNull();
    expect(() => acceptCommunityRules('en')).not.toThrow();
    expect(() => clearCommunityRulesConsent()).not.toThrow();
  });
});
