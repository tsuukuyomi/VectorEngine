import type { Point2D } from '../math/mat3';

export function lerp(a: number, b: number, t: number): number {
	return a + (b - a) * t;
}

export function lerpPoint(a: Point2D, b: Point2D, t: number): Point2D {
	return {
		x: lerp(a.x, b.x, t),
		y: lerp(a.y, b.y, t),
	};
}

export function quadraticPoint(p0: Point2D, p1: Point2D, p2: Point2D, t: number): Point2D {
	const u = 1 - t;
	const uu = u * u;
	const tt = t * t;
	const w1 = 2 * u * t;
	return {
		x: uu * p0.x + w1 * p1.x + tt * p2.x,
		y: uu * p0.y + w1 * p1.y + tt * p2.y,
	};
}

export function cubicPoint(p0: Point2D, p1: Point2D, p2: Point2D, p3: Point2D, t: number): Point2D {
	const u = 1 - t;
	const uu = u * u;
	const tt = t * t;
	const uuu = uu * u;
	const ttt = tt * t;
	return {
		x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
		y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
	};
}

export function pointDistanceToSegment(point: Point2D, a: Point2D, b: Point2D): number {
	const abx = b.x - a.x;
	const aby = b.y - a.y;
	const apx = point.x - a.x;
	const apy = point.y - a.y;
	const lengthSquared = abx * abx + aby * aby;

	if (lengthSquared === 0) {
		return Math.hypot(apx, apy);
	}

	const t = Math.max(0, Math.min(1, (apx * abx + apy * aby) / lengthSquared));
	const closest = {
		x: a.x + t * abx,
		y: a.y + t * aby,
	};
	return Math.hypot(point.x - closest.x, point.y - closest.y);
}

export function pointDistanceToPolyline(point: Point2D, polyline: Point2D[]): number {
	if (polyline.length === 0) {
		return Infinity;
	}

	if (polyline.length === 1) {
		return Math.hypot(point.x - polyline[0].x, point.y - polyline[0].y);
	}

	let minDistance = Infinity;

	for (let index = 0; index < polyline.length - 1; index += 1) {
		minDistance = Math.min(minDistance, pointDistanceToSegment(point, polyline[index], polyline[index + 1]));
	}

	return minDistance;
}

export function pointInTriangle(point: Point2D, a: Point2D, b: Point2D, c: Point2D): boolean {
	const sign = (p1: Point2D, p2: Point2D, p3: Point2D) => (p1.x - p3.x) * (p2.y - p3.y) - (p2.x - p3.x) * (p1.y - p3.y);
	const d1 = sign(point, a, b);
	const d2 = sign(point, b, c);
	const d3 = sign(point, c, a);
	const hasNegative = d1 < 0 || d2 < 0 || d3 < 0;
	const hasPositive = d1 > 0 || d2 > 0 || d3 > 0;
	return !(hasNegative && hasPositive);
}

export function averagePoint(points: Point2D[]): Point2D {
	if (points.length === 0) {
		return { x: 0, y: 0 };
	}

	const total = points.reduce(
		(accumulator, point) => ({ x: accumulator.x + point.x, y: accumulator.y + point.y }),
		{ x: 0, y: 0 },
	);

	return {
		x: total.x / points.length,
		y: total.y / points.length,
	};
}

export function centerPoints(points: Point2D[]): { center: Point2D; localPoints: Point2D[] } {
	const center = averagePoint(points);
	return {
		center,
		localPoints: points.map((point) => ({ x: point.x - center.x, y: point.y - center.y })),
	};
}

export function boundsFromLocalPoints(points: Point2D[]) {
	let minX = Infinity;
	let minY = Infinity;
	let maxX = -Infinity;
	let maxY = -Infinity;

	for (const point of points) {
		minX = Math.min(minX, point.x);
		minY = Math.min(minY, point.y);
		maxX = Math.max(maxX, point.x);
		maxY = Math.max(maxY, point.y);
	}

	return { minX, minY, maxX, maxY };
}

export function estimateSegmentCount(points: Point2D[], flatness: number, minimum = 16, maximum = 256): number {
	if (points.length < 2) {
		return minimum;
	}

	let polylineLength = 0;
	for (let index = 0; index < points.length - 1; index += 1) {
		polylineLength += Math.hypot(points[index + 1].x - points[index].x, points[index + 1].y - points[index].y);
	}

	const safeFlatness = Math.max(flatness, 0.25);
	return Math.max(minimum, Math.min(maximum, Math.ceil(polylineLength / safeFlatness)));
}

export function flattenSampledPolyline(points: Point2D[]): Point2D[] {
	return points.slice();
}
