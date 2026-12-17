import {describe,it,expect} from 'vitest';
import {scheduleFor,labFlag,courseDay} from './health.js';
describe('health',()=>{it('schedule',()=>{const s=scheduleFor('2026-01-01',{},'2026-05-01');expect(s.visits[1].due).toBe('2026-03-01');expect(s.overdue).toBeGreaterThan(0)});
it('lab',()=>{expect(labFlag('40.2','34','40')).toBe('high')});
it('course',()=>{expect(courseDay('2026-01-01',5,'2026-01-02').day).toBe(2)})});
