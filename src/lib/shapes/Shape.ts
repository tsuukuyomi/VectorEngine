import { mat3, type Mat3, type Point2D } from '../math/mat3';
import { hexToRGBA, type RGBA, type RasterRenderer } from '../raster/RasterRenderer';

export interface Transform {
	x: number;
	y: number;
	rotation: number;
	scaleX: number;
	scaleY: number;
}

export interface Bounds {
	minX: number;
	minY: number;
	maxX: number;
	maxY: number;
}

export interface ShapeOptions {
	id?: string;
	transform?: Partial<Transform>;
	fillStyle?: string;
	fillOpacity?: number;
	strokeStyle?: string;
	strokeWidth?: number;
	strokeOpacity?: number;
	flatness?: number;
}

export interface ShapeJSON {
	type: string;
	id: string;
	transform: Transform;
	fillStyle: string;
	fillOpacity: number;
	strokeStyle: string;
	strokeWidth: number;
	strokeOpacity: number;
	[key: string]: unknown;
}

let nextShapeId = 1;

export function createShapeId(prefix: string) {
	return `${prefix}-${nextShapeId++}`;
}

export function boundsFromPoints(points: Point2D[]): Bounds {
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

function clamp01(value: number): number {
	return Math.max(0, Math.min(1, value));
}

function averageScale(m: Mat3): number {
	const scaleX = Math.hypot(m[0], m[3]);
	const scaleY = Math.hypot(m[1], m[4]);
	return (scaleX + scaleY) / 2;
}

export abstract class Shape {
	readonly id: string;
	transform: Transform;
	fillStyle: string;
	fillOpacity: number;
	strokeStyle: string;
	strokeWidth: number;
	strokeOpacity: number;

	protected constructor(options: ShapeOptions = {}) {
		this.id = options.id ?? createShapeId(this.constructor.name.toLowerCase());
		this.transform = {
			x: options.transform?.x ?? 0,
			y: options.transform?.y ?? 0,
			rotation: options.transform?.rotation ?? 0,
			scaleX: options.transform?.scaleX ?? 1,
			scaleY: options.transform?.scaleY ?? 1,
		};
		this.fillStyle = options.fillStyle ?? '#60a5fa';
		this.fillOpacity = options.fillOpacity ?? 1;
		this.strokeStyle = options.strokeStyle ?? '#0f172a';
		this.strokeWidth = options.strokeWidth ?? 1;
		this.strokeOpacity = options.strokeOpacity ?? 1;
	}

	getLocalToDeviceMatrix(): Mat3 {
		return mat3.fromTransform(
			this.transform.x,
			this.transform.y,
			this.transform.rotation,
			this.transform.scaleX,
			this.transform.scaleY,
		);
	}

	getDeviceToLocalMatrix(): Mat3 {
		return mat3.invert(this.getLocalToDeviceMatrix()) ?? mat3.identity();
	}

	transformPointToDevice(px: number, py: number): Point2D {
		return mat3.transformPoint(this.getLocalToDeviceMatrix(), px, py);
	}

	transformPointToLocal(px: number, py: number): Point2D {
		return mat3.transformPoint(this.getDeviceToLocalMatrix(), px, py);
	}

	getCenter(): Point2D {
		return this.transformPointToDevice(0, 0);
	}

	protected toJSONBase() {
		return {
			id: this.id,
			transform: { ...this.transform },
			fillStyle: this.fillStyle,
			fillOpacity: this.fillOpacity,
			strokeStyle: this.strokeStyle,
			strokeWidth: this.strokeWidth,
			strokeOpacity: this.strokeOpacity,
		};
	}

	resizeFromDeviceAABB(minX: number, minY: number, maxX: number, maxY: number) {
		const localBounds = this.getLocalBounds();
		const localWidth = Math.max(localBounds.maxX - localBounds.minX, 1e-6);
		const localHeight = Math.max(localBounds.maxY - localBounds.minY, 1e-6);
		const width = maxX - minX;
		const height = maxY - minY;

		this.transform.x = (minX + maxX) / 2;
		this.transform.y = (minY + maxY) / 2;
		this.transform.scaleX = width / localWidth;
		this.transform.scaleY = height / localHeight;
	}

	setBounds(minX: number, minY: number, maxX: number, maxY: number) {
		this.resizeFromDeviceAABB(minX, minY, maxX, maxY);
	}

	clone(): this {
		return this.copy() as this;
	}

	protected getFillRGBA(): RGBA {
		return hexToRGBA(this.fillStyle, Math.round(255 * clamp01(this.fillOpacity)));
	}

	protected getStrokeRGBA(): RGBA {
		return hexToRGBA(this.strokeStyle, Math.round(255 * clamp01(this.strokeOpacity)));
	}

	protected getDeviceStrokeWidth(): number {
		return this.strokeWidth * averageScale(this.getLocalToDeviceMatrix());
	}

	protected abstract copy(): Shape;

	abstract drawRaster(r: RasterRenderer): void;
	abstract hitTest(px: number, py: number): boolean;
	abstract getBounds(): Bounds;
	abstract getLocalBounds(): Bounds;
	abstract toJSON(): ShapeJSON;
}