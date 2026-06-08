import { test, expect } from "vitest";
import { mat3, type Mat3 } from "./mat3";

/**
 * Проверяет, что две матрицы равны с учетом погрешности
 */
function expectMatCloseTo(actual: Mat3, expected: Mat3, eps = 1e-9) {
    for (let i = 0; i < 9; i++) {
        expect(actual[i]).toBeCloseTo(expected[i], Math.log10(1 / eps));
    }
}

/**
 * Проверяет, что матрица - аффинная (нижняя строка [0, 0, 1])
 */
function expectAffine(m: Mat3) {
    expect(m[6]).toBeCloseTo(0);
    expect(m[7]).toBeCloseTo(0);
    expect(m[8]).toBeCloseTo(1);
}

test("Единичная матрица: полная матрица", () => {
    const I = mat3.identity();
    const expected: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    expectMatCloseTo(I, expected);
    expectAffine(I);
});

test("Трансляция: матрица и трансформирование точки", () => {
    // Сдвиг на (10, -5)
    const tx = 10, ty = -5;
    const T = mat3.translate(tx, ty);
    const expected: Mat3 = [1, 0, tx, 0, 1, ty, 0, 0, 1];
    expectMatCloseTo(T, expected);
    expectAffine(T);

    // Проверяем трансформирование точки
    const p = mat3.transformPoint(T, 3, 4);
    expect(p.x).toBeCloseTo(3 + tx);
    expect(p.y).toBeCloseTo(4 + ty);
});

test("Масштабирование: матрица и поведение точки", () => {
    // Масштабирование на (2, 0.5)
    const sx = 2, sy = 0.5;
    const S = mat3.scale(sx, sy);
    const expected: Mat3 = [sx, 0, 0, 0, sy, 0, 0, 0, 1];
    expectMatCloseTo(S, expected);
    expectAffine(S);

    // Проверяем трансформирование точки
    const p = mat3.transformPoint(S, 4, 6);
    expect(p.x).toBeCloseTo(4 * sx);
    expect(p.y).toBeCloseTo(6 * sy);
});

test("Поворот: 0 и 90 градусов (явные ожидаемые значения)", () => {
    // Поворот на 0 должен быть единичной матрицей
    const r0 = mat3.rotate(0);
    expectMatCloseTo(r0, mat3.identity());
    expectAffine(r0);

    // Поворот на 90 градусов
    const angle = Math.PI / 2;
    const r90 = mat3.rotate(angle);
    const expected90: Mat3 = [
        Math.cos(angle), -Math.sin(angle), 0,
        Math.sin(angle), Math.cos(angle), 0,
        0, 0, 1
    ];
    expectMatCloseTo(r90, expected90);
    expectAffine(r90);

    // Проверяем трансформирование: (1, 0) -> (0, 1)
    const p = mat3.transformPoint(r90, 1, 0);
    expect(p.x).toBeCloseTo(0);
    expect(p.y).toBeCloseTo(1);
});

test("Композиция: поведение равно scale->rotate->translate", () => {
    // Параметры трансформации
    const tx = 100, ty = 50, angle = Math.PI / 4, sx = 2, sy = 1;
    const M = mat3.fromTransform(tx, ty, angle, sx, sy);

    // Ручное применение операций по очереди
    const local = { x: 1, y: 0 };
    const scaled = { x: local.x * sx, y: local.y * sy };
    const rotated = {
        x: scaled.x * Math.cos(angle) - scaled.y * Math.sin(angle),
        y: scaled.x * Math.sin(angle) + scaled.y * Math.cos(angle)
    };
    const translated = { x: rotated.x + tx, y: rotated.y + ty };

    // Результат через матрицу должен совпадать
    const pFromM = mat3.transformPoint(M, local.x, local.y);
    expect(pFromM.x).toBeCloseTo(translated.x);
    expect(pFromM.y).toBeCloseTo(translated.y);

    expectAffine(M);
});

test("Умножение: свойство что A*B эквивалентна применению A после B", () => {
    // Две случайные трансформации
    const A = mat3.fromTransform(5, 7, 0.2, 1.5, 0.8);
    const B = mat3.fromTransform(-3, 2, Math.PI / 6, 0.5, 2);

    // Различные тестовые точки
    const points = [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 0, y: 1 },
        { x: 2.3, y: -1.7 },
        { x: -4.1, y: 3.2 }
    ];

    // Проверяем что (A*B)(p) == A(B(p))
    for (const pt of points) {
        const AB = mat3.multiply(A, B);
        const p1 = mat3.transformPoint(AB, pt.x, pt.y);

        // Применяем B, потом A (в правильном порядке)
        const pB = mat3.transformPoint(B, pt.x, pt.y);
        const p2 = mat3.transformPoint(A, pB.x, pB.y);

        expect(p1.x).toBeCloseTo(p2.x);
        expect(p1.y).toBeCloseTo(p2.y);
    }

    // Проверяем что единичная матрица не меняет результат
    const I = mat3.identity();
    expectMatCloseTo(mat3.multiply(A, I), A);
    expectMatCloseTo(mat3.multiply(I, A), A);
});

test("Инверсия: туда-обратно для точек и вырожденные случаи", () => {
    // Различные тестовые случаи
    const cases = [
        { tx: 0, ty: 0, r: 0, sx: 1, sy: 1 },          // Единичная матрица
        { tx: 10, ty: 20, r: 0.5, sx: 2, sy: 3 },     // Сложная трансформация
        { tx: -5, ty: 4, r: -0.8, sx: 0.7, sy: 0.9 }  // Отрицательный поворот
    ];

    for (const c of cases) {
        // Создаем матрицу и её инверсию
        const M = mat3.fromTransform(c.tx, c.ty, c.r, c.sx, c.sy);
        const inv = mat3.invert(M);
        expect(inv).not.toBeNull();
        if (!inv) continue;

        // Проверяем что M * M^-1 * p == p (туда-обратно)
        const pts = [
            { x: 0, y: 0 },
            { x: 1, y: 2 },
            { x: -3.3, y: 4.4 }
        ];
        for (const p of pts) {
            const pDev = mat3.transformPoint(M, p.x, p.y);
            const pBack = mat3.transformPoint(inv, pDev.x, pDev.y);
            expect(pBack.x).toBeCloseTo(p.x);
            expect(pBack.y).toBeCloseTo(p.y);
        }
    }

    // Вырожденные случаи (масштаб в 0) - инверсия должна вернуть null
    expect(mat3.invert(mat3.scale(0, 1))).toBeNull();
    expect(mat3.invert(mat3.scale(1, 0))).toBeNull();
});

test("Случайная проверка: трансформирование точки совпадает с ручным вычислением", () => {
    // 30 различных детерминированных случаев
    for (let i = 0; i < 30; i++) {
        // Генерируем различные параметры
        const tx = (i % 7) - 3;
        const ty = ((i * 3) % 11) - 5;
        const angle = (i * 0.37) % (2 * Math.PI);
        const sx = 0.2 + ((i % 5) * 0.6);
        const sy = 0.3 + ((i % 3) * 0.8);
        const M = mat3.fromTransform(tx, ty, angle, sx, sy);
        const px = (i % 5) - 2.5;
        const py = ((i * 2) % 7) - 3.5;

        // Результат через функцию
        const pFromM = mat3.transformPoint(M, px, py);

        // Ручное вычисление: scale -> rotate -> translate
        const scaled = { x: px * sx, y: py * sy };
        const rotated = {
            x: scaled.x * Math.cos(angle) - scaled.y * Math.sin(angle),
            y: scaled.x * Math.sin(angle) + scaled.y * Math.cos(angle)
        };
        const manual = { x: rotated.x + tx, y: rotated.y + ty };

        // Результаты должны совпадать
        expect(pFromM.x).toBeCloseTo(manual.x);
        expect(pFromM.y).toBeCloseTo(manual.y);
        expectAffine(M);
    }
});
