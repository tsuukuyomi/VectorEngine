export { Shape } from './Shape';
export { Rect } from './Rect';
export { Line } from './Line';
export { Oval } from './Oval';
export { Triangle } from './Triangle';
export { QuadraticBezier } from './QuadraticBezier';
export { CubicBezier } from './CubicBezier';
export { PathBezier } from './PathBezier';
export type { Bounds, ShapeJSON, ShapeOptions, Transform } from './Shape';
export type { PathBezierMode } from './PathBezier';

import { Rect } from './Rect';
import { Line } from './Line';
import { Oval } from './Oval';
import { Triangle } from './Triangle';
import { QuadraticBezier } from './QuadraticBezier';
import { CubicBezier } from './CubicBezier';
import { PathBezier } from './PathBezier';
import type { ShapeJSON } from './Shape';
import type { PathBezierMode } from './PathBezier';

export function shapeFromJSON(savedShape: ShapeJSON) {
  const options = {
    id: savedShape.id,
    transform: { ...savedShape.transform },
    fillStyle: savedShape.fillStyle,
    fillOpacity: savedShape.fillOpacity,
    strokeStyle: savedShape.strokeStyle,
    strokeWidth: savedShape.strokeWidth,
    strokeOpacity: savedShape.strokeOpacity,
  };

  switch (savedShape.type) {
    case 'rect':
      return new Rect(savedShape.width as number, savedShape.height as number, options);
    case 'oval':
      return new Oval(savedShape.rx as number, savedShape.ry as number, options);
    case 'line':
      return new Line(
        savedShape.startX as number,
        savedShape.startY as number,
        savedShape.endX as number,
        savedShape.endY as number,
        options,
      );
    case 'triangle':
      return new Triangle(
        (savedShape.points as any)[0],
        (savedShape.points as any)[1],
        (savedShape.points as any)[2],
        options,
      );
    case 'quadraticBezier':
      return new QuadraticBezier(
        (savedShape.points as any)[0],
        (savedShape.points as any)[1],
        (savedShape.points as any)[2],
        {
          ...options,
          flatness: savedShape.flatness as number,
        },
      );
    case 'cubicBezier':
      return new CubicBezier(
        (savedShape.points as any)[0],
        (savedShape.points as any)[1],
        (savedShape.points as any)[2],
        (savedShape.points as any)[3],
        {
          ...options,
          flatness: savedShape.flatness as number,
        },
      );
    case 'pathBezier':
      return new PathBezier(savedShape.points as any, {
        ...options,
        flatness: savedShape.flatness as number,
        closed: savedShape.closed as boolean,
        mode: savedShape.mode as PathBezierMode,
      });
    default:
      throw new Error(`Unsupported shape type: ${savedShape.type}`);
  }
}
