import { describe, it, expect } from 'vitest';
import { newLadder, applyOutcome, parentInstructions } from './foodLadders.js';

describe('food ladders', () => {
  it('tolerated advances, reaction steps back and pauses', () => {
    let l = newLadder('p1', 'milk');
    l = applyOutcome(l, 'tolerated', 'half biscuit');
    expect(l.currentStep).toBe(1);
    l = applyOutcome(l, 'reaction', 'hives');
    expect(l.currentStep).toBe(0);
    expect(l.status).toBe('paused');
    expect(l.log).toHaveLength(2);
  });
  it('completes at the top rung', () => {
    let l = { ...newLadder('p1', 'egg'), currentStep: 5 };
    l = applyOutcome(l, 'tolerated');
    expect(l.status).toBe('completed');
  });
  it('parent instructions name the current step', () => {
    const text = parentInstructions(newLadder('p1', 'milk'), 'Malek');
    expect(text).toContain('Malek');
    expect(text).toContain('الخطوة الحالية 1');
  });
});
