import { expect, test } from 'vitest';
import { crowd } from './cases';

test('at least 95% of notes are fully right across random singers', () => expect(crowd(31, 60)).toBeGreaterThan(0.95), 60000);
