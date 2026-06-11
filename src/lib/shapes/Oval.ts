import { type RasterRenderer } from '../raster/RasterRenderer';
import { Shape, type Bounds, type ShapeJSON, type ShapeOptions } from './Shape';

const OVAL_SAMPLES = 72;

export class Oval extends Shape {
	readonly rx: number;
	readonly ry: number;

	constructor(rx: number, ry: number, options: ShapeOptions = {}) {
		super(options);
		this.rx = rx;
		this.ry = ry;
	}

	drawRaster(r: RasterRenderer) {
		const points = Array.from({ length: OVAL_SAMPLES }, (_, index) => {
			const angle = (index / OVAL_SAMPLES) * Math.PI * 2;
			return this.transformPointToDevice(this.rx * Math.cos(angle), this.ry * Math.sin(angle));
		});

		if (this.fillOpacity > 0) {
			r.fillPolygon(points, this.getFillRGBA());
		}

		if (this.strokeOpacity > 0 && this.strokeWidth > 0) {
			r.strokePolygon(points, this.getStrokeRGBA(), this.getDeviceStrokeWidth());
		}
	}

	hitTest(px: number, py: number): boolean {
		const point = this.transformPointToLocal(px, py);
		if (this.rx === 0 || this.ry === 0) {
			return false;
		}

		const value = (point.x * point.x) / (this.rx * this.rx) + (point.y * point.y) / (this.ry * this.ry);
		return value <= 1;
	}

	getBounds(): Bounds {
		const matrix = this.getLocalToDeviceMatrix();
		const center = this.transformPointToDevice(0, 0);
		const halfWidth = Math.abs(matrix[0]) * this.rx + Math.abs(matrix[1]) * this.ry;
		const halfHeight = Math.abs(matrix[3]) * this.rx + Math.abs(matrix[4]) * this.ry;

		return {
			minX: center.x - halfWidth,
			minY: center.y - halfHeight,
			maxX: center.x + halfWidth,
			maxY: center.y + halfHeight,
		};
	}

	getLocalBounds(): Bounds {
		return {
			minX: -this.rx,
			minY: -this.ry,
			maxX: this.rx,
			maxY: this.ry,
		};
	}

	toJSON(): ShapeJSON {
		return {
			type: 'oval',
			id: this.id,
			transform: { ...this.transform },
			fillStyle: this.fillStyle,
			fillOpacity: this.fillOpacity,
			strokeStyle: this.strokeStyle,
			strokeWidth: this.strokeWidth,
			strokeOpacity: this.strokeOpacity,
		};
	}

	protected copy(): Oval {
		return new Oval(this.rx, this.ry, {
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