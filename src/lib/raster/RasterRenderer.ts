export type RGBA = { r: number; g: number; b: number; a: number };

export type LineAlg = 'bresenham' | 'wu';

/**
 * Ограничивает значение байта в диапазон [0, 255]
 */
export function clampByte(v: number): number {
	if (v < 0) return 0;
	if (v > 255) return 255;
	return v;
}

/**
 * Парсит HEX-строку в объект RGBA
 * Поддерживает форматы: "#FF0000", "#F00", "FF0000", "F00"
 */
export function hexToRGBA(hex: string, alpha = 255): RGBA {
	let cleanHex = hex.replace(/^#/, '');

	// Если 3-символьный формат, разверни в 6-символьный
	if (cleanHex.length === 3) {
		cleanHex = cleanHex
			.split('')
			.map((char) => char + char)
			.join('');
	}

	// Парсим RGB
	const r = parseInt(cleanHex.substring(0, 2), 16);
	const g = parseInt(cleanHex.substring(2, 4), 16);
	const b = parseInt(cleanHex.substring(4, 6), 16);

	return {
		r: isNaN(r) ? 0 : clampByte(r),
		g: isNaN(g) ? 0 : clampByte(g),
		b: isNaN(b) ? 0 : clampByte(b),
		a: clampByte(alpha),
	};
}

export class RasterRenderer {
	private ctx: CanvasRenderingContext2D;
	private imageData: ImageData | null = null;
	private buf!: Uint8ClampedArray;

	width = 0; // физические пиксели
	height = 0; // физические пиксели
	dpr = 1;

	private canvas: HTMLCanvasElement;
	private _onWindowResize: () => void;
	private lineAlg: LineAlg = 'bresenham';

	constructor(canvas: HTMLCanvasElement) {
		this.canvas = canvas;
		const ctx = canvas.getContext('2d');

		if (!ctx) {
			throw new Error('No 2D context');
		}

		this.ctx = ctx;
		this._onWindowResize = () => this.resize();
		window.addEventListener('resize', this._onWindowResize);

		this.resize();
	}

	dispose() {
		window.removeEventListener('resize', this._onWindowResize);
	}

	setLineAlgorithm(a: LineAlg) {
		this.lineAlg = a;
	}

	getLineAlgorithm(): LineAlg {
		return this.lineAlg;
	}

	/**
	 * Управляющий метод рисования линий
	 */
	drawLine(x0: number, y0: number, x1: number, y1: number, color: RGBA) {
		if (this.lineAlg === 'wu') {
			this.drawLineWu(x0, y0, x1, y1, color);
		} else {
			this.drawLineBrassenham(x0, y0, x1, y1, color);
		}
	}

	/**
	 * Вычисляет 1D индекс в массиве buf по 2D координатам (x, y)
	 * Формула: I(x, y) = (y * width + x) * 4
	 */
	private idx(x: number, y: number): number {
		// Округляем координаты в целые числа
		x = Math.floor(x);
		y = Math.floor(y);

		// Проверяем границы
		if (x < 0 || x >= this.width || y < 0 || y >= this.height) {
			return -1;
		}

		return (y * this.width + x) * 4;
	}

	/**
	 * Устанавливает пиксель в буфер
	 */
	setPixel(x: number, y: number, color: RGBA) {
		const i = this.idx(x, y);
		if (i === -1) return;

		this.buf[i] = color.r;
		this.buf[i + 1] = color.g;
		this.buf[i + 2] = color.b;
		this.buf[i + 3] = color.a;
	}

	/**
	 * Альфа-блендинг пикселя (Source Over)
	 * Используется для полупрозрачных пикселей (например, при антиалиасинге)
	 */
	private blendPixel(x: number, y: number, color: RGBA, alphaFactor = 1) {
		const i = this.idx(x, y);
		if (i === -1) return;

		// Нормализуем значения в диапазон [0, 1]
		const alphaSrc = (color.a * alphaFactor) / 255;
		const rSrc = color.r;
		const gSrc = color.g;
		const bSrc = color.b;

		const rDst = this.buf[i];
		const gDst = this.buf[i + 1];
		const bDst = this.buf[i + 2];
		const aDst = this.buf[i + 3] / 255;

		// Используем Premultiplied Alpha формулу:
		// C_out = C_src + C_dst * (1 - alpha_src)
		const alphaOut = alphaSrc + aDst * (1 - alphaSrc);

		if (alphaOut === 0) {
			this.buf[i] = 0;
			this.buf[i + 1] = 0;
			this.buf[i + 2] = 0;
			this.buf[i + 3] = 0;
		} else {
			this.buf[i] = clampByte((rSrc * alphaSrc + rDst * aDst * (1 - alphaSrc)) / alphaOut);
			this.buf[i + 1] = clampByte((gSrc * alphaSrc + gDst * aDst * (1 - alphaSrc)) / alphaOut);
			this.buf[i + 2] = clampByte((bSrc * alphaSrc + bDst * aDst * (1 - alphaSrc)) / alphaOut);
			this.buf[i + 3] = clampByte(alphaOut * 255);
		}
	}

	/**
	 * Изменяет размер буфера с учетом devicePixelRatio
	 */
	resize() {
		this.dpr = window.devicePixelRatio || 1;

		// CSS размер (видимый размер на странице)
		const cssWidth = this.canvas.clientWidth;
		const cssHeight = this.canvas.clientHeight;

		// Физический размер с учетом DPR
		this.width = Math.ceil(cssWidth * this.dpr);
		this.height = Math.ceil(cssHeight * this.dpr);

		// Установляем физический размер canvas
		this.canvas.width = this.width;
		this.canvas.height = this.height;

		// Установляем CSS размер (чтобы canvas отображался нужного размера)
		this.canvas.style.width = `${cssWidth}px`;
		this.canvas.style.height = `${cssHeight}px`;

		// Создаем новый ImageData с физическими размерами
		this.imageData = this.ctx.createImageData(this.width, this.height);
		this.buf = this.imageData.data;
	}

	/**
	 * Очищает буфер перед новым кадром
	 */
	beginFrame(clear = true) {
		if (!this.buf || !this.imageData) {
			return;
		}

		if (clear) {
			// Заполняем буфер нулями (прозрачный черный)
			this.buf.fill(0);
		}
	}

	/**
	 * Выводит буфер на экран
	 */
	commit() {
		if (!this.imageData) {
			return;
		}

		this.ctx.putImageData(this.imageData, 0, 0);
	}

	/**
	 * Алгоритм Брезенхема для рисования линий
	 */
	drawLineBrassenham(x0: number, y0: number, x1: number, y1: number, color: RGBA) {
		x0 = Math.floor(x0);
		y0 = Math.floor(y0);
		x1 = Math.floor(x1);
		y1 = Math.floor(y1);

		const dx = Math.abs(x1 - x0);
		const dy = Math.abs(y1 - y0);
		const sx = x0 < x1 ? 1 : -1;
		const sy = y0 < y1 ? 1 : -1;

		let err = dx - dy;
		let x = x0;
		let y = y0;

		while (true) {
			this.setPixel(x, y, color);

			if (x === x1 && y === y1) break;

			const e2 = 2 * err;
			if (e2 > -dy) {
				err -= dy;
				x += sx;
			}
			if (e2 < dx) {
				err += dx;
				y += sy;
			}
		}
	}

	/**
	 * Алгоритм Ву (Xiaolin Wu) с антиалиасингом
	 */
	drawLineWu(x0: number, y0: number, x1: number, y1: number, color: RGBA) {
		if (x0 === x1 && y0 === y1) {
			this.blendPixel(x0, y0, color, 1);
			return;
		}

		let steep = Math.abs(y1 - y0) > Math.abs(x1 - x0);
		if (steep) {
			[x0, y0] = [y0, x0];
			[x1, y1] = [y1, x1];
		}

		if (x0 > x1) {
			[x0, x1] = [x1, x0];
			[y0, y1] = [y1, y0];
		}

		const dx = x1 - x0;
		const dy = y1 - y0;
		const gradient = dx === 0 ? 0 : dy / dx;

		const xEnd1 = Math.round(x0);
		const yEnd1 = y0 + gradient * (xEnd1 - x0);
		const xGap1 = this.rfpart(x0 + 0.5);
		const xPixel1 = xEnd1;
		const yPixel1 = this.ipart(yEnd1);

		if (steep) {
			this.blendPixel(yPixel1, xPixel1, color, this.rfpart(yEnd1) * xGap1);
			this.blendPixel(yPixel1 + 1, xPixel1, color, this.fpart(yEnd1) * xGap1);
		} else {
			this.blendPixel(xPixel1, yPixel1, color, this.rfpart(yEnd1) * xGap1);
			this.blendPixel(xPixel1, yPixel1 + 1, color, this.fpart(yEnd1) * xGap1);
		}

		let intery = yEnd1 + gradient;

		const xEnd2 = Math.round(x1);
		const yEnd2 = y1 + gradient * (xEnd2 - x1);
		const xGap2 = this.fpart(x1 + 0.5);
		const xPixel2 = xEnd2;
		const yPixel2 = this.ipart(yEnd2);

		for (let x = xPixel1 + 1; x < xPixel2; x++) {
			if (steep) {
				this.blendPixel(this.ipart(intery), x, color, this.rfpart(intery));
				this.blendPixel(this.ipart(intery) + 1, x, color, this.fpart(intery));
			} else {
				this.blendPixel(x, this.ipart(intery), color, this.rfpart(intery));
				this.blendPixel(x, this.ipart(intery) + 1, color, this.fpart(intery));
			}
			intery += gradient;
		}

		if (steep) {
			this.blendPixel(yPixel2, xPixel2, color, this.rfpart(yEnd2) * xGap2);
			this.blendPixel(yPixel2 + 1, xPixel2, color, this.fpart(yEnd2) * xGap2);
		} else {
			this.blendPixel(xPixel2, yPixel2, color, this.rfpart(yEnd2) * xGap2);
			this.blendPixel(xPixel2, yPixel2 + 1, color, this.fpart(yEnd2) * xGap2);
		}
	}

	/**
	 * Вспомогательная функция для вычисления дробной части числа
	 */
	private ipart(x: number): number {
		return Math.floor(x);
	}

	private fpart(x: number): number {
		return x - Math.floor(x);
	}

	private rfpart(x: number): number {
		return 1 - this.fpart(x);
	}

	/**
	 * Рисует горизонтальную линию (используется для заливки)
	 */
	private drawHSpan(y: number, x0: number, x1: number, color: RGBA) {
		// Нормализуем x0 и x1
		if (x0 > x1) {
			[x0, x1] = [x1, x0];
		}

		x0 = Math.max(0, Math.floor(x0));
		x1 = Math.min(this.width - 1, Math.floor(x1));

		for (let x = x0; x <= x1; x++) {
			// Если цвет полупрозрачный — выполняем альфа-блендинг
			if (color.a < 255) {
				this.blendPixel(x, y, color, 1);
			} else {
				this.setPixel(x, y, color);
			}
		}
	}

	/**
	 * Заполняет круг
	 */
	fillCircle(cx: number, cy: number, radius: number, color: RGBA) {
		cx = Math.floor(cx);
		cy = Math.floor(cy);
		radius = Math.floor(radius);

		for (let y = -radius; y <= radius; y++) {
			const dy = cy + y;
			if (dy < 0 || dy >= this.height) continue;

			const dx = Math.sqrt(radius * radius - y * y);
			const x0 = cx - dx;
			const x1 = cx + dx;

			this.drawHSpan(dy, x0, x1, color);
		}
	}

	/**
	 * Заполняет многоугольник (алгоритм сканирующей строки)
	 */
	fillPolygon(points: { x: number; y: number }[], color: RGBA) {
		if (points.length < 3) return;

		// Найти границы y
		let minY = Infinity;
		let maxY = -Infinity;

		for (const p of points) {
			minY = Math.min(minY, p.y);
			maxY = Math.max(maxY, p.y);
		}

		minY = Math.max(0, Math.floor(minY));
		maxY = Math.min(this.height - 1, Math.floor(maxY));

		// Для каждой строки y найти пересечения с ребрами
		for (let y = minY; y <= maxY; y++) {
			const intersections: number[] = [];

			for (let i = 0; i < points.length; i++) {
				const p1 = points[i];
				const p2 = points[(i + 1) % points.length];

				// Пропускаем горизонтальные ребра
				if (p1.y === p2.y) continue;

				// Проверяем, пересекает ли сканирующая строка это ребро
				const minEdgeY = Math.min(p1.y, p2.y);
				const maxEdgeY = Math.max(p1.y, p2.y);

				if (y + 0.5 < minEdgeY || y + 0.5 > maxEdgeY) continue;

				// Вычисляем x-координату пересечения
				const t = (y + 0.5 - p1.y) / (p2.y - p1.y);
				const x = p1.x + t * (p2.x - p1.x);

				intersections.push(x);
			}

			// Сортируем пересечения слева направо
			intersections.sort((a, b) => a - b);

			// Применяем правило четности (Even-Odd)
			for (let i = 0; i < intersections.length - 1; i += 2) {
				const x0 = intersections[i];
				const x1 = intersections[i + 1];

				this.drawHSpan(y, x0, x1, color);
			}
		}
	}

	/**
	 * Рисует толстую линию (контур)
	 */
	strokeLine(x0: number, y0: number, x1: number, y1: number, color: RGBA, width = 1) {
		if (width <= 1) {
			this.drawLine(x0, y0, x1, y1, color);
			return;
		}

		const half = width / 2;

		// Вектор направления
		const dx = x1 - x0;
		const dy = y1 - y0;
		const len = Math.sqrt(dx * dx + dy * dy);

		if (len === 0) {
			// Рисуем круг если начало и конец совпадают
			this.fillCircle(x0, y0, half, color);
			return;
		}

		// Нормаль к линии
		const nx = -dy / len;
		const ny = dx / len;

		// 4 вершины прямоугольника
		const p1x = x0 + nx * half;
		const p1y = y0 + ny * half;
		const p2x = x0 - nx * half;
		const p2y = y0 - ny * half;
		const p3x = x1 + nx * half;
		const p3y = y1 + ny * half;
		const p4x = x1 - nx * half;
		const p4y = y1 - ny * half;

		// Рисуем прямоугольник
		const poly = [
			{ x: p1x, y: p1y },
			{ x: p3x, y: p3y },
			{ x: p4x, y: p4y },
			{ x: p2x, y: p2y },
		];

		this.fillPolygon(poly, color);

		// Добавляем круглые шапки в начало и конец
		this.fillCircle(x0, y0, half, color);
		this.fillCircle(x1, y1, half, color);
	}

	/**
	 * Рисует контур многоугольника
	 */
	strokePolygon(points: { x: number; y: number }[], color: RGBA, width = 1) {
		if (points.length < 2) return;

		// Рисуем каждый отрезок
		for (let i = 0; i < points.length; i++) {
			const p1 = points[i];
			const p2 = points[(i + 1) % points.length];

			this.strokeLine(p1.x, p1.y, p2.x, p2.y, color, width);
		}
	}

	/**
	 * Рисует открытую ломаную без замыкания последней точки на первую
	 */
	strokePolyline(points: { x: number; y: number }[], color: RGBA, width = 1) {
		if (points.length < 2) return;

		for (let i = 0; i < points.length - 1; i++) {
			const p1 = points[i];
			const p2 = points[i + 1];

			this.strokeLine(p1.x, p1.y, p2.x, p2.y, color, width);
		}
	}
}
