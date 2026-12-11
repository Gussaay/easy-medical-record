import { describe, it, expect } from 'vitest';
import { newPackage, useSession, packageBalanceText } from './packages.js';

describe('session packages', () => {
  it('tracks remaining sessions and never goes negative', () => {
    let pkg = newPackage('p1', { name: 'Nutrition', sessions: 2, price: 1000 });
    pkg = useSession(useSession(useSession(pkg)));
    expect(pkg.used).toBe(2);
    expect(packageBalanceText(pkg, 'Omar')).toContain('المتبقي: 0');
  });
});
