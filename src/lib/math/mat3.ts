/**
 * mat3.ts - Реализация матриц 3x3 для 2D аффинных преобразований
 * Формат хранения: row-major [ m00, m01, m02, m10, m11, m12, m20, m21, m22 ]
 */

export type Mat3 = [
    number, number, number,
    number, number, number,
    number, number, number
];

export interface Point2D {
    x: number;
    y: number;
}

/**
 * Эпсилон для сравнения чисел с плавающей точкой
 */
export const EPS = 1e-10;

export const mat3 = {
    /**
     * Создает единичную матрицу (без преобразований)
     */
    identity(): Mat3 {
        return [1, 0, 0, 0, 1, 0, 0, 0, 1];
    },

    /**
     * Умножает две матрицы 3x3: результат = a * b
     * Использует row-major индексацию: index = row * 3 + col
     */
    multiply(a: Mat3, b: Mat3): Mat3 {
        const result: Mat3 = [0, 0, 0, 0, 0, 0, 0, 0, 0];

        for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 3; c++) {
                let sum = 0;
                for (let k = 0; k < 3; k++) {
                    // a[r * 3 + k] — элементы строки r в матрице a
                    // b[k * 3 + c] — элементы столбца c в матрице b
                    sum += a[r * 3 + k] * b[k * 3 + c];
                }
                result[r * 3 + c] = sum;
            }
        }

        return result;
    },

    /**
     * Создает матрицу трансляции (перемещения)
     * Сдвигает точку на вектор (tx, ty)
     */
    translate(tx: number, ty: number): Mat3 {
        return [
            1, 0, tx, // строка 0: x' = 1*x + 0*y + tx
            0, 1, ty, // строка 1: y' = 0*x + 1*y + ty
            0, 0, 1   // строка 2: техническая строка
        ];
    },

    /**
     * Создает матрицу масштабирования
     * Масштабирует точку на (sx, sy) относительно начала координат
     */
    scale(sx: number, sy: number): Mat3 {
        return [
            sx, 0, 0, // строка 0: только X изменяется
            0, sy, 0, // строка 1: только Y изменяется
            0, 0, 1   // строка 2: техническая строка
        ];
    },

    /**
     * Создает матрицу поворота
     * Вращает точку на угол (в радианах) вокруг начала координат
     */
    rotate(rad: number): Mat3 {
        const c = Math.cos(rad);
        const s = Math.sin(rad);

        return [
            c, -s, 0, // строка 0: учитывает влияние x и y на новый x'
            s, c, 0,  // строка 1: учитывает влияние x и y на новый y'
            0, 0, 1   // строка 2: техническая строка
        ];
    },

    /**
     * Создает составную матрицу трансформации из компонентов
     * Порядок: Translate * (Rotate * Scale)
     * Применяется в порядке: сначала масштаб, затем поворот, затем перемещение
     */
    fromTransform(
        tx: number,
        ty: number,
        rotationRad: number,
        sx: number,
        sy: number
    ): Mat3 {
        const t = mat3.translate(tx, ty);
        const r = mat3.rotate(rotationRad);
        const s = mat3.scale(sx, sy);

        // Сначала масштаб, затем поворот, затем перемещение
        // Математически: T * (R * S)
        const rs = mat3.multiply(r, s);
        return mat3.multiply(t, rs);
    },

    /**
     * Трансформирует точку (x, y) с помощью матрицы m
     * Возвращает {x: x', y: y'} где:
     *   x' = m[0]*x + m[1]*y + m[2]
     *   y' = m[3]*x + m[4]*y + m[5]
     */
    transformPoint(m: Mat3, x: number, y: number): Point2D {
        return {
            // строка 0 * [x, y, 1]
            x: m[0] * x + m[1] * y + m[2],
            // строка 1 * [x, y, 1]
            y: m[3] * x + m[4] * y + m[5]
        };
    },

    /**
     * Инвертирует матрицу 3x3 аффинного преобразования (нижняя строка всегда [0, 0, 1])
     * Возвращает null если матрица вырожденная (определитель = 0)
     *
     * Для аффинной матрицы:
     *   [a  b  tx]
     *   [c  d  ty]
     *   [0  0   1]
     *
     * Обратная матрица:
     *   [d/det  -b/det  (b*ty - d*tx)/det]
     *   [-c/det  a/det  (c*tx - a*ty)/det]
     *   [0       0      1]
     *
     * где det = a*d - b*c
     */
    invert(m: Mat3): Mat3 | null {
        const a = m[0];
        const b = m[1];
        const tx = m[2];
        const c = m[3];
        const d = m[4];
        const ty = m[5];

        // Вычисляем определитель
        const det = a * d - b * c;

        // Проверяем, не вырожденная ли матрица
        if (Math.abs(det) < EPS) {
            return null;
        }

        const invDet = 1.0 / det;

        return [
            d * invDet,                     // новый a
            -b * invDet,                    // новый b
            (b * ty - d * tx) * invDet,     // новый tx
            -c * invDet,                    // новый c
            a * invDet,                     // новый d
            (c * tx - a * ty) * invDet,     // новый ty
            0, 0, 1                         // техническая строка
        ];
    }
};
