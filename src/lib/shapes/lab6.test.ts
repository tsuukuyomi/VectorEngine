import { expect, test } from 'vitest';
import { Triangle } from './Triangle';
import { QuadraticBezier } from './QuadraticBezier';
import { CubicBezier } from './CubicBezier';
import { PathBezier } from './PathBezier';

test('Triangle detects inside, edge, and outside points', () => {
	const triangle = new Triangle(
		{ x: 0, y: 0 },
		{ x: 100, y: 0 },
		{ x: 50, y: 100 },
	);

	expect(triangle.hitTest(50, 40)).toBe(true);
	expect(triangle.hitTest(50, 0)).toBe(true);
	expect(triangle.hitTest(90, 90)).toBe(false);

	const bounds = triangle.getBounds();
	expect(bounds.minX).toBeLessThan(bounds.maxX);
	expect(bounds.minY).toBeLessThan(bounds.maxY);
	expect(triangle.toJSON().type).toBe('triangle');
});

test('QuadraticBezier evaluates, flattens and reacts to control point changes', () => {
	const curve = new QuadraticBezier(
		{ x: 0, y: 0 },
		{ x: 50, y: 100 },
		{ x: 100, y: 0 },
		{ flatness: 4, strokeWidth: 6 },
	);

	const mid = curve.evalLocal(0.5);
	const midDevice = curve.transformPointToDevice(mid.x, mid.y);
	expect(midDevice.x).toBeCloseTo(50);
	expect(midDevice.y).toBeCloseTo(50);
	expect(curve.flattenLocalPoints().length).toBeGreaterThan(10);
	expect(curve.hitTest(50, 50)).toBe(true);

	curve.setControlPoint(1, { x: 50, y: 180 });
	const movedMid = curve.evalLocal(0.5);
	expect(movedMid.y).toBeGreaterThan(50);
	expect(curve.toJSON().type).toBe('quadraticBezier');
});

test('CubicBezier evaluates and flattens with flatness control', () => {
	const curve = new CubicBezier(
		{ x: 0, y: 0 },
		{ x: 30, y: 100 },
		{ x: 70, y: -100 },
		{ x: 100, y: 0 },
		{ flatness: 3, strokeWidth: 6 },
	);

	const mid = curve.evalLocal(0.5);
	const midDevice = curve.transformPointToDevice(mid.x, mid.y);
	expect(midDevice.x).toBeCloseTo(50);
	expect(Math.abs(mid.y)).toBeLessThan(40);
	expect(curve.flattenLocalPoints().length).toBeGreaterThan(15);
	expect(curve.hitTest(50, 5)).toBe(true);
	expect(curve.toJSON().type).toBe('cubicBezier');
});

test('Bezier drawRaster uses an open polyline for open curves', () => {
	const curve = new QuadraticBezier(
		{ x: 0, y: 0 },
		{ x: 50, y: 100 },
		{ x: 100, y: 0 },
		{ flatness: 4 },
	);

	let polygonCalls = 0;
	let polylineCalls = 0;
	const renderer = {
		strokePolygon: () => {
			polygonCalls += 1;
		},
		strokePolyline: () => {
			polylineCalls += 1;
		},
	} as unknown as import('../raster/RasterRenderer').RasterRenderer;

	curve.drawRaster(renderer);

	expect(polylineCalls).toBe(1);
	expect(polygonCalls).toBe(0);
});

test('PathBezier supports polyline, control point editing, and Catmull conversion', () => {
	const path = new PathBezier(
		[
			{ x: 0, y: 0 },
			{ x: 50, y: 0 },
			{ x: 100, y: 50 },
			{ x: 150, y: 0 },
		],
		{ mode: 'polyline', strokeWidth: 4, flatness: 5 },
	);

	expect(path.hitTest(50, 0)).toBe(true);
	expect(path.hitTest(50, 20)).toBe(false);

	path.addPointLocal({ x: 200, y: 25 });
	expect(path.getControlPoints().length).toBe(5);
	path.setControlPoint(1, { x: 60, y: 10 });
	expect(path.getControlPoints()[1].y).toBe(10);
	path.removePoint(4);
	expect(path.getControlPoints().length).toBe(4);

	const catmullPath = new PathBezier(
		[
			{ x: 0, y: 0 },
			{ x: 40, y: 80 },
			{ x: 80, y: 20 },
			{ x: 120, y: 70 },
		],
		{ mode: 'catmull', closed: true, strokeWidth: 5, flatness: 5 },
	);

	expect(catmullPath.catmullToBeziers().length).toBeGreaterThan(0);
	expect(catmullPath.toJSON().closed).toBe(true);
	expect(catmullPath.toJSON().mode).toBe('catmull');
});

test('Closed PathBezier still uses a closed polygon stroke', () => {
	const path = new PathBezier(
		[
			{ x: 0, y: 0 },
			{ x: 40, y: 80 },
			{ x: 80, y: 20 },
		],
		{ mode: 'polyline', closed: true, strokeWidth: 5, flatness: 5 },
	);

	let polygonCalls = 0;
	let polylineCalls = 0;
	const renderer = {
		strokePolygon: () => {
			polygonCalls += 1;
		},
		strokePolyline: () => {
			polylineCalls += 1;
		},
	} as unknown as import('../raster/RasterRenderer').RasterRenderer;

	path.drawRaster(renderer);

	expect(polygonCalls).toBe(1);
	expect(polylineCalls).toBe(0);
});

test('Flatness changes the sampled curve density', () => {
	const coarse = new QuadraticBezier(
		{ x: 0, y: 0 },
		{ x: 50, y: 120 },
		{ x: 100, y: 0 },
		{ flatness: 20 },
	);
	const fine = new QuadraticBezier(
		{ x: 0, y: 0 },
		{ x: 50, y: 120 },
		{ x: 100, y: 0 },
		{ flatness: 2 },
	);

	expect(fine.flattenLocalPoints().length).toBeGreaterThan(coarse.flattenLocalPoints().length);
});