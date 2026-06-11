import { type RasterRenderer } from '../raster/RasterRenderer';
import { boundsFromPoints, Shape, type Bounds, type ShapeJSON, type ShapeOptions } from './Shape';

export class Rect extends Shape {
	readonly width: number;
	readonly height: number;

	constructor(width: number, height: number, options: ShapeOptions = {}) {
		super(options);
		this.width = width;
		this.height = height;
	}

	drawRaster(r: RasterRenderer) {
		const localPoints = [
			{ x: -this.width / 2, y: -this.height / 2 },
			{ x: this.width / 2, y: -this.height / 2 },
			{ x: this.width / 2, y: this.height / 2 },
			{ x: -this.width / 2, y: this.height / 2 },
		];
		const devicePoints = localPoints.map((point) => this.transformPointToDevice(point.x, point.y));

		if (this.fillOpacity > 0) {
			r.fillPolygon(devicePoints, this.getFillRGBA());
		}

		if (this.strokeOpacity > 0 && this.strokeWidth > 0) {
			r.strokePolygon(devicePoints, this.getStrokeRGBA(), this.getDeviceStrokeWidth());
		}
	}

	hitTest(px: number, py: number): boolean {
		const point = this.transformPointToLocal(px, py);
		return Math.abs(point.x) <= this.width / 2 && Math.abs(point.y) <= this.height / 2;
	}

	getBounds(): Bounds {
		const devicePoints = [
			{ x: -this.width / 2, y: -this.height / 2 },
			{ x: this.width / 2, y: -this.height / 2 },
			{ x: this.width / 2, y: this.height / 2 },
			{ x: -this.width / 2, y: this.height / 2 },
		].map((point) => this.transformPointToDevice(point.x, point.y));

		return boundsFromPoints(devicePoints);
	}

	getLocalBounds(): Bounds {
		return {
			minX: -this.width / 2,
			minY: -this.height / 2,
			maxX: this.width / 2,
			maxY: this.height / 2,
		};
	}

	toJSON(): ShapeJSON {
		return {
			type: 'rect',
			id: this.id,
			transform: { ...this.transform },
			fillStyle: this.fillStyle,
			fillOpacity: this.fillOpacity,
			strokeStyle: this.strokeStyle,
			strokeWidth: this.strokeWidth,
			strokeOpacity: this.strokeOpacity,
		};
	}

	protected copy(): Rect {
		return new Rect(this.width, this.height, {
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