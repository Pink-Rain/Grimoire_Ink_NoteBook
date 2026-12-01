import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const { merge, same } = require('../../app/merge.js') as {
  merge: (a: any, b: any) => any;
  same: (a: any, b: any) => boolean;
};

const rec = (id: string, m: number, extra: object = {}) => ({ id, _m: m, deleted: false, ...extra });

describe('fusion des données (synchro)', () => {
  it('garde la version la plus récente de chaque élément', () => {
    const a = { notes: [rec('n1', 10, { t: 'ici' }), rec('n2', 5, { t: 'ancien' })], _stamps: {} };
    const b = { notes: [rec('n1', 3, { t: 'là-bas ancien' }), rec('n2', 9, { t: 'là-bas récent' })], _stamps: {} };
    const m = merge(a, b);
    expect(m.notes.find((n: any) => n.id === 'n1').t).toBe('ici');
    expect(m.notes.find((n: any) => n.id === 'n2').t).toBe('là-bas récent');
  });

  it('ajoute ce qui n’existe que d’un côté, et propage une suppression', () => {
    const a = { books: [rec('b1', 1), rec('b2', 8, { deleted: true })], _stamps: {} };
    const b = { books: [rec('b1', 1), rec('b2', 2), rec('b3', 4)], _stamps: {} };
    const m = merge(a, b);
    expect(m.books.map((x: any) => x.id)).toEqual(['b1', 'b2', 'b3']);
    expect(m.books.find((x: any) => x.id === 'b2').deleted).toBe(true);
  });

  it('suit l’ordre du côté qui l’a changé en dernier', () => {
    const a = { books: [rec('b2', 1), rec('b1', 1)], _stamps: { 'books#ordre': 50 } };
    const b = { books: [rec('b1', 1), rec('b2', 1), rec('b4', 2)], _stamps: { 'books#ordre': 10 } };
    expect(merge(a, b).books.map((x: any) => x.id)).toEqual(['b2', 'b1', 'b4']);
  });

  it('fusionne les collections-objets clé par clé', () => {
    const a = { libStickers: { pc: ['a'], phone: [] }, _stamps: { 'libStickers.pc': 9, 'libStickers.phone': 1 } };
    const b = { libStickers: { pc: ['vieux'], phone: ['tel'] }, _stamps: { 'libStickers.pc': 2, 'libStickers.phone': 7 } };
    expect(merge(a, b).libStickers).toEqual({ pc: ['a'], phone: ['tel'] });
  });

  it('sans version distante, rien ne change', () => {
    const a = { notes: [rec('n1', 1)], _stamps: {} };
    expect(same(merge(a, null), a)).toBe(true);
  });
});
