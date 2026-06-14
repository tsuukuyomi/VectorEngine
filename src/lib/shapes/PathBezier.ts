import { type RasterRenderer } from '../raster/RasterRenderer';
import { type Bounds, type ShapeJSON, type ShapeOptions, Shape } from './Shape';
import { averagePoint, boundsFromLocalPoints, cubicPoint, estimateSegmentCount, pointDistanceToPolyline } from './geometry';
import type { Point2D } from '../math/mat3';

export type PathBezierMode = 'polyline' | 'bezier' | 'catmull';

type CubicSegment = [Point2D, Point2D, Point2D, Point2D];

function clonePoints(points: Point2D[]): Point2D[] {
	return points.map((point) => ({ ...point }));
}

function offsetPoints(points: Point2D[], offset: Point2D): Point2D[] {
	return points.map((point) => ({ x: point.x - offset.x, y: point.y - offset.y }));
}

export class PathBezier extends Shape {
	private points: Point2D[];
	readonly closed: boolean;
	readonly mode: PathBezierMode;
	readonly flatness: number;

	constructor(points: Point2D[], options: ShapeOptions & { closed?: boolean; mode?: PathBezierMode } = {}) {
		const center = averagePoint(points);
		super({
			...options,
			transform: {
				...options.transform,
				x: center.x + (options.transform?.x ?? 0),
				y: center.y + (options.transform?.y ?? 0),
			},
		});
		this.points = offsetPoints(points, center);
		this.closed = options.closed ?? false;
		this.mode = options.mode ?? 'polyline';
		this.flatness = options.flatness ?? 8;
	}

	getControlPoints(): Point2D[] {
		return clonePoints(this.points);
	}

	setControlPoint(index: number, point: Point2D) {
		if (index < 0 || index >= this.points.length) {
			return;
		}

		this.points[index] = { ...point };
	}

	addPointLocal(point: Point2D, insertAtIndex?: number) {
		const nextPoints = clonePoints(this.points);
		if (insertAtIndex === undefined || insertAtIndex < 0 || insertAtIndex > nextPoints.length) {
			nextPoints.push({ ...point });
		} else {
			nextPoints.splice(insertAtIndex, 0, { ...point });
		}
		this.points = nextPoints;
	}

	removePoint(index: number) {
		if (index < 0 || index >= this.points.length) {
			return;
		}

		this.points = this.points.filter((_, currentIndex) => currentIndex !== index);
	}

	private localPolylinePoints(): Point2D[] {
		if (this.mode === 'polyline') {
			return clonePoints(this.points);
		}

		if (this.mode === 'bezier') {
			const samples: Point2D[] = [];
			const segments = this.toCubicSegments();
			for (const segment of segments) {
				const steps = estimateSegmentCount(segment, this.flatness);
				for (let index = 0; index <= steps; index += 1) {
					const point = cubicPoint(segment[0], segment[1], segment[2], segment[3], index / steps);
					if (samples.length === 0 || index > 0) {
						samples.push(point);
					}
				}
			}
			return samples;
		}

		return this.catmullToBezierPolyline();
	}

	private toCubicSegments(): CubicSegment[] {
		const segments: CubicSegment[] = [];
		for (let index = 0; index + 3 < this.points.length; index += 3) {
			segments.push([this.points[index], this.points[index + 1], this.points[index + 2], this.points[index + 3]]);
		}
		return segments;
	}

	catmullToBeziers(): CubicSegment[] {
		const source = this.points;
		if (source.length < 2) {
			return [];
		}

		const segments: CubicSegment[] = [];
		const count = source.length;
		const getPoint = (index: number): Point2D => {
			if (this.closed) {
				const wrapped = ((index % count) + count) % count;
				return source[wrapped];
			}
			return source[Math.max(0, Math.min(count - 1, index))];
		};

		const segmentCount = this.closed ? count : count - 1;
		for (let index = 0; index < segmentCount; index += 1) {
			const p0 = getPoint(index - 1);
			const p1 = getPoint(index);
			const p2 = getPoint(index + 1);
			const p3 = getPoint(index + 2);
			segments.push([
				p1,
				{ x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 },
				{ x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 },
				p2,
			]);
		}

		return segments;
	}

	private catmullToBezierPolyline(): Point2D[] {
		const beziers = this.catmullToBeziers();
		const points: Point2D[] = [];
		for (const segment of beziers) {
			const steps = estimateSegmentCount(segment, this.flatness);
			for (let index = 0; index <= steps; index += 1) {
				const point = cubicPoint(segment[0], segment[1], segment[2], segment[3], index / steps);
				if (points.length === 0 || index > 0) {
					points.push(point);
				}
			}
		}
		return points;
	}

	drawRaster(r: RasterRenderer) {
		const devicePoints = this.localPolylinePoints().map((point) => this.transformPointToDevice(point.x, point.y));
		if (this.strokeOpacity > 0 && this.strokeWidth > 0) {
			if (this.closed) {
				r.strokePolygon(devicePoints, this.getStrokeRGBA(), this.getDeviceStrokeWidth());
			} else {
				r.strokePolyline(devicePoints, this.getStrokeRGBA(), this.getDeviceStrokeWidth());
			}
		}
	}

	hitTest(px: number, py: number): boolean {
		const point = this.transformPointToLocal(px, py);
		const polyline = this.localPolylinePoints();
		if (this.closed && polyline.length > 1) {
			polyline.push(polyline[0]);
		}
		return pointDistanceToPolyline(point, polyline) <= this.strokeWidth / 2 + this.flatness / 2;
	}

	getBounds(): Bounds {
		return boundsFromLocalPoints(this.localPolylinePoints().map((point) => this.transformPointToDevice(point.x, point.y)));
	}

	getLocalBounds(): Bounds {
		return boundsFromLocalPoints(this.localPolylinePoints());
	}

	toJSON(): ShapeJSON {
		return {
			type: 'pathBezier',
			id: this.id,
			transform: { ...this.transform },
			fillStyle: this.fillStyle,
			fillOpacity: this.fillOpacity,
			strokeStyle: this.strokeStyle,
			strokeWidth: this.strokeWidth,
			strokeOpacity: this.strokeOpacity,
			flatness: this.flatness,
			closed: this.closed,
			mode: this.mode,
			points: this.getControlPoints(),
		};
	}

	protected copy(): PathBezier {
		const clone = new PathBezier([{ x: 0, y: 0 }, { x: 1, y: 0 }], {
			id: this.id,
			transform: { ...this.transform },
			fillStyle: this.fillStyle,
			fillOpacity: this.fillOpacity,
			strokeStyle: this.strokeStyle,
			strokeWidth: this.strokeWidth,
			strokeOpacity: this.strokeOpacity,
			flatness: this.flatness,
			closed: this.closed,
			mode: this.mode,
		});
		clone.points = this.getControlPoints();
		return clone;
	}
}