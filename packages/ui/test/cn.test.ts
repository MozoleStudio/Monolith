import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cn } from '../src/utils/cn.ts';

describe('cn — conditional join and utility conflict resolution', () => {
  it('joins truthy class names and drops falsy branches', () => {
    assert.equal(cn('a', false, null, undefined, 'b'), 'a b');
    assert.equal(cn('a', ''), 'a');
  });

  it('keeps the last value for a competing utility so caller overrides win', () => {
    assert.equal(cn('px-2 py-1', 'px-4'), 'py-1 px-4');
    assert.equal(cn('bg-[var(--surface-2)]', 'bg-transparent'), 'bg-transparent');
    assert.equal(cn('text-sm', 'text-[15px]'), 'text-[15px]');
  });

  it('resolves conflicts inside variant and state prefixes only within the same variant', () => {
    assert.equal(
      cn('enabled:hover:bg-[var(--accent-hover)]', 'enabled:hover:bg-[var(--surface-3)]'),
      'enabled:hover:bg-[var(--surface-3)]',
    );
    assert.equal(
      cn('bg-[var(--surface-2)]', 'data-[highlighted]:bg-[var(--surface-3)]'),
      'bg-[var(--surface-2)] data-[highlighted]:bg-[var(--surface-3)]',
    );
  });

  it('preserves Monolith semantic classes tailwind-merge does not manage', () => {
    assert.equal(
      cn('monolith-shape glass-meniscus monolith-focusable', 'rounded-none'),
      'monolith-shape glass-meniscus monolith-focusable rounded-none',
    );
  });

  it('accepts arrays and objects like clsx', () => {
    assert.equal(cn(['a', false, ['b']], { c: true, d: false }), 'a b c');
  });
});
