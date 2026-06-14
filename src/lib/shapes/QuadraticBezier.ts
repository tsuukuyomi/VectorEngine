import { type RasterRenderer } from '../raster/RasterRenderer';
import { type Bounds, type ShapeJSON, type ShapeOptions, Shape } from './Shape';
import { boundsFromLocalPoints, centerPoints, estimateSegmentCount, pointDistanceToPolyline, quadraticPoint } from './geometry';
import type { Point2D } from '../math/mat3';

export class QuadraticBezier extends Shape {
	private points: Point2D[];
	readonly flatness: number;

	constructor(p0: Point2D, p1: Point2D, p2: Point2D, options: ShapeOptions = {}) {
		const centered = centerPoints([p0, p1, p2]);
		super({
			...options,
			transform: {
				...options.transform,
				x: centered.center.x + (options.transform?.x ?? 0),
				y: centered.center.y + (options.transform?.y ?? 0),
			},
		});
		this.points = centered.localPoints;
		this.flatness = options.flatness ?? 8;
	}

	getControlPoints(): Point2D[] {
		return this.points.map((point) => ({ ...point }));
	}

	setControlPoint(index: number, point: Point2D) {
		if (index < 0 || index >= this.points.length) {
			return;
		}

		this.points[index] = { ...point };
	}

	evalLocal(t: number): Point2D {
		return quadraticPoint(this.points[0], this.points[1], this.points[2], t);
	}

	flattenLocalPoints(): Point2D[] {
		const steps = estimateSegmentCount(this.points, this.flatness);
		const samples: Point2D[] = [];
		for (let index = 0; index <= steps; index += 1) {
			samples.push(this.evalLocal(index / steps));
		}
		return samples;
	}

	drawRaster(r: RasterRenderer) {
		const points = this.flattenLocalPoints().map((point) => this.transformPointToDevice(point.x, point.y));
		if (this.strokeOpacity > 0 && this.strokeWidth > 0) {
			r.strokePolyline(points, this.getStrokeRGBA(), this.getDeviceStrokeWidth());
		}
	}

	hitTest(px: number, py: number): boolean {
		const point = this.transformPointToLocal(px, py);
		return pointDistanceToPolyline(point, this.flattenLocalPoints()) <= this.strokeWidth / 2 + this.flatness / 2;
	}

	getBounds(): Bounds {
		return boundsFromLocalPoints(this.flattenLocalPoints().map((point) => this.transformPointToDevice(point.x, point.y)));
	}

	getLocalBounds(): Bounds {
		return boundsFromLocalPoints(this.flattenLocalPoints());
	}

	toJSON(): ShapeJSON {
		return {
			type: 'quadraticBezier',
			id: this.id,
			transform: { ...this.transform },
			fillStyle: this.fillStyle,
			fillOpacity: this.fillOpacity,
			strokeStyle: this.strokeStyle,
			strokeWidth: this.strokeWidth,
			strokeOpacity: this.strokeOpacity,
			flatness: this.flatness,
			points: this.getControlPoints(),
		};
	}

	protected copy(): QuadraticBezier {
		const clone = new QuadraticBezier(
			{ x: 0, y: 0 },
			{ x: 1, y: 0 },
			{ x: 0, y: 1 },
			{
				id: this.id,
				transform: { ...this.transform },
				fillStyle: this.fillStyle,
				fillOpacity: this.fillOpacity,
				strokeStyle: this.strokeStyle,
				strokeWidth: this.strokeWidth,
				strokeOpacity: this.strokeOpacity,
				flatness: this.flatness,
			},
		);
		clone.points = this.getControlPoints();
		return clone;
	}
}