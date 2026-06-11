import { expect, test } from 'vitest';
import { Rect } from './Rect';
import { Line } from './Line';
import { Oval } from './Oval';

test('Rect hitTest and bounds work in local and device space', () => {
	const rect = new Rect(80, 40, {
		transform: { x: 100, y: 50 },
		strokeWidth: 3,
	});

	expect(rect.hitTest(100, 50)).toBe(true);
	expect(rect.hitTest(139, 69)).toBe(true);
	expect(rect.hitTest(141, 50)).toBe(false);

	const bounds = rect.getBounds();
	expect(bounds.minX).toBeCloseTo(60);
	expect(bounds.minY).toBeCloseTo(30);
	expect(bounds.maxX).toBeCloseTo(140);
	expect(bounds.maxY).toBeCloseTo(70);

	const localBounds = rect.getLocalBounds();
	expect(localBounds.minX).toBeCloseTo(-40);
	expect(localBounds.maxX).toBeCloseTo(40);
});

test('Line hitTest uses distance to segment and clone preserves data', () => {
	const line = Line.fromEndpoints(0, 0, 100, 0, {
		transform: { x: 20, y: 10 },
		strokeWidth: 8,
	});

	expect(line.hitTest(70, 10)).toBe(true);
	expect(line.hitTest(70, 18)).toBe(false);

	const clone = line.clone();
	expect(clone).not.toBe(line);
	expect(clone.toJSON()).toEqual(line.toJSON());
});

test('Oval hitTest and bounds follow ellipse geometry', () => {
	const oval = new Oval(60, 30, {
		transform: { x: 200, y: 100, rotation: Math.PI / 6 },
	});

	expect(oval.hitTest(200, 100)).toBe(true);
	expect(oval.hitTest(260, 100)).toBe(false);

	const bounds = oval.getBounds();
	expect(bounds.maxX).toBeGreaterThan(bounds.minX);
	expect(bounds.maxY).toBeGreaterThan(bounds.minY);

	const localBounds = oval.getLocalBounds();
	expect(localBounds.minX).toBeCloseTo(-60);
	expect(localBounds.maxY).toBeCloseTo(30);
});

test('setBounds updates transform through base resize logic', () => {
	const rect = new Rect(20, 10);
	rect.setBounds(10, 20, 50, 40);

	expect(rect.getCenter().x).toBeCloseTo(30);
	expect(rect.getCenter().y).toBeCloseTo(30);
	expect(rect.getBounds().minX).toBeCloseTo(10);
	expect(rect.getBounds().maxY).toBeCloseTo(40);
});