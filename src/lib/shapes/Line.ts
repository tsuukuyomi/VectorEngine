import { type RasterRenderer } from '../raster/RasterRenderer';
import { boundsFromPoints, Shape, type Bounds, type ShapeJSON, type ShapeOptions } from './Shape';

export class Line extends Shape {
	readonly startX: number;
	readonly startY: number;
	readonly endX: number;
	readonly endY: number;

	constructor(startX: number, startY: number, endX: number, endY: number, options: ShapeOptions = {}) {
		super(options);
		this.startX = startX;
		this.startY = startY;
		this.endX = endX;
		this.endY = endY;
	}

	static fromEndpoints(x0: number, y0: number, x1: number, y1: number, options: ShapeOptions = {}) {
		const centerX = (x0 + x1) / 2;
		const centerY = (y0 + y1) / 2;
		return new Line(x0 - centerX, y0 - centerY, x1 - centerX, y1 - centerY, {
			...options,
			transform: {
				...options.transform,
				x: centerX + (options.transform?.x ?? 0),
				y: centerY + (options.transform?.y ?? 0),
			},
		});
	}

	drawRaster(r: RasterRenderer) {
		const p0 = this.transformPointToDevice(this.startX, this.startY);
		const p1 = this.transformPointToDevice(this.endX, this.endY);

		if (this.strokeOpacity > 0 && this.strokeWidth > 0) {
			r.strokeLine(p0.x, p0.y, p1.x, p1.y, this.getStrokeRGBA(), this.getDeviceStrokeWidth());
		}
	}

	hitTest(px: number, py: number): boolean {
		const point = this.transformPointToLocal(px, py);
		const ax = this.startX;
		const ay = this.startY;
		const bx = this.endX;
		const by = this.endY;
		const abx = bx - ax;
		const aby = by - ay;
		const apx = point.x - ax;
		const apy = point.y - ay;
		const abLengthSquared = abx * abx + aby * aby;

		if (abLengthSquared === 0) {
			return Math.hypot(apx, apy) <= this.strokeWidth / 2;
		}

		const t = Math.max(0, Math.min(1, (apx * abx + apy * aby) / abLengthSquared));
		const closestX = ax + t * abx;
		const closestY = ay + t * aby;
		return Math.hypot(point.x - closestX, point.y - closestY) <= this.strokeWidth / 2;
	}

	getBounds(): Bounds {
		return boundsFromPoints([
			this.transformPointToDevice(this.startX, this.startY),
			this.transformPointToDevice(this.endX, this.endY),
		]);
	}

	getLocalBounds(): Bounds {
		return boundsFromPoints([
			{ x: this.startX, y: this.startY },
			{ x: this.endX, y: this.endY },
		]);
	}

	toJSON(): ShapeJSON {
		return {
			type: 'line',
			id: this.id,
			transform: { ...this.transform },
			fillStyle: this.fillStyle,
			fillOpacity: this.fillOpacity,
			strokeStyle: this.strokeStyle,
			strokeWidth: this.strokeWidth,
			strokeOpacity: this.strokeOpacity,
		};
	}

	protected copy(): Line {
		return new Line(this.startX, this.startY, this.endX, this.endY, {
			id: this.id,
			transform: { ...this.transform },
			fillStyle: this.fillStyle,
			fillOpacity: this.fillOpacity,
			strokeStyle: this.strokeStyle,
			strokeWidth: this.strokeWidth,
			strokeOpacity: this.strokeOpacity,
		});
	}
}