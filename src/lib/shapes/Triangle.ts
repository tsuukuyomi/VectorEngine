import { type RasterRenderer } from '../raster/RasterRenderer';
import { boundsFromPoints, type Bounds, type ShapeJSON, type ShapeOptions, Shape } from './Shape';
import { centerPoints, pointInTriangle } from './geometry';
import type { Point2D } from '../math/mat3';

export class Triangle extends Shape {
	private points: Point2D[];

	constructor(a: Point2D, b: Point2D, c: Point2D, options: ShapeOptions = {}) {
		const centered = centerPoints([a, b, c]);
		super({
			...options,
			transform: {
				...options.transform,
				x: centered.center.x + (options.transform?.x ?? 0),
				y: centered.center.y + (options.transform?.y ?? 0),
			},
		});
		this.points = centered.localPoints;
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

	drawRaster(r: RasterRenderer) {
		const devicePoints = this.points.map((point) => this.transformPointToDevice(point.x, point.y));

		if (this.fillOpacity > 0) {
			r.fillPolygon(devicePoints, this.getFillRGBA());
		}

		if (this.strokeOpacity > 0 && this.strokeWidth > 0) {
			r.strokePolygon(devicePoints, this.getStrokeRGBA(), this.getDeviceStrokeWidth());
		}
	}

	hitTest(px: number, py: number): boolean {
		const point = this.transformPointToLocal(px, py);
		return pointInTriangle(point, this.points[0], this.points[1], this.points[2]);
	}

	getBounds(): Bounds {
		const devicePoints = this.points.map((point) => this.transformPointToDevice(point.x, point.y));
		return boundsFromPoints(devicePoints);
	}

	getLocalBounds(): Bounds {
		return boundsFromPoints(this.points);
	}

	toJSON(): ShapeJSON {
		return {
			type: 'triangle',
			id: this.id,
			transform: { ...this.transform },
			fillStyle: this.fillStyle,
			fillOpacity: this.fillOpacity,
			strokeStyle: this.strokeStyle,
			strokeWidth: this.strokeWidth,
			strokeOpacity: this.strokeOpacity,
			points: this.getControlPoints(),
		};
	}

	protected copy(): Triangle {
		const clone = new Triangle(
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
			},
		);
		clone.points = this.getControlPoints();
		return clone;
	}
}