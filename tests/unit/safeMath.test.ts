import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateExpression } from '../../lib/safeMath.ts';

describe('evaluateExpression (disguise calculator, no eval)', () => {
  it('does arithmetic with precedence and parentheses', () => {
    assert.equal(evaluateExpression('1+2*3'), 7);
    assert.equal(evaluateExpression('(1+2)*3'), 9);
    assert.equal(evaluateExpression('-4/2'), -2);
    assert.equal(evaluateExpression('0.1+0.2'), 0.3);
  });
  it('rejects code, junk, division by zero and huge input', () => {
    for (const bad of ['alert(1)', 'constructor', '1+', '(1', '1/0', '2**3', '1'.repeat(101), '1;2', '']) {
      assert.equal(evaluateExpression(bad), null, bad);
    }
  });
});
