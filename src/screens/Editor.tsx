import { useParams, Link, useLocation } from 'react-router-dom';
import { useEffect, useRef, useState, type WheelEvent } from 'react';
import { mat3, type Point2D } from '../lib/math/mat3';
import { RasterRenderer, LineAlg, hexToRGBA } from '../lib/raster/RasterRenderer';
import { CubicBezier, Line, Oval, PathBezier, QuadraticBezier, Rect, Triangle, type Bounds, type Shape, type Transform } from '../lib/shapes';
import './Editor.css';

interface Project {
  id: string;
  name: string;
  date: string;
  shapes?: SavedShape[];
}

interface ShapeSnapshot {
  shapes: Shape[];
  selectedShapeId: string | null;
  selectedControlPointIndex: number | null;
}

type SavedShape =
  | {
      type: 'rect';
      id: string;
      transform: Transform;
      fillStyle: string;
      fillOpacity: number;
      strokeStyle: string;
      strokeWidth: number;
      strokeOpacity: number;
      width: number;
      height: number;
    }
  | {
      type: 'oval';
      id: string;
      transform: Transform;
      fillStyle: string;
      fillOpacity: number;
      strokeStyle: string;
      strokeWidth: number;
      strokeOpacity: number;
      rx: number;
      ry: number;
    }
  | {
      type: 'line';
      id: string;
      transform: Transform;
      fillStyle: string;
      fillOpacity: number;
      strokeStyle: string;
      strokeWidth: number;
      strokeOpacity: number;
      startX: number;
      startY: number;
      endX: number;
      endY: number;
    }
  | {
      type: 'triangle';
      id: string;
      transform: Transform;
      fillStyle: string;
      fillOpacity: number;
      strokeStyle: string;
      strokeWidth: number;
      strokeOpacity: number;
      points: Point2D[];
    }
  | {
      type: 'quadraticBezier';
      id: string;
      transform: Transform;
      fillStyle: string;
      fillOpacity: number;
      strokeStyle: string;
      strokeWidth: number;
      strokeOpacity: number;
      flatness: number;
      points: Point2D[];
    }
  | {
      type: 'cubicBezier';
      id: string;
      transform: Transform;
      fillStyle: string;
      fillOpacity: number;
      strokeStyle: string;
      strokeWidth: number;
      strokeOpacity: number;
      flatness: number;
      points: Point2D[];
    }
  | {
      type: 'pathBezier';
      id: string;
      transform: Transform;
      fillStyle: string;
      fillOpacity: number;
      strokeStyle: string;
      strokeWidth: number;
      strokeOpacity: number;
      flatness: number;
      closed: boolean;
      mode: 'polyline' | 'bezier' | 'catmull';
      points: Point2D[];
    };

const STORAGE_KEY = 'raster-projects';
const CANVAS_WIDTH = 1200;
const CANVAS_HEIGHT = 700;
const MIN_DIMENSION = 24;
const HANDLE_RADIUS = 7;
const CONTROL_POINT_RADIUS = 6;
const ROTATE_HANDLE_DISTANCE = 38;
const MAX_HISTORY_STEPS = 50;

type ResizeHandle = 'nw' | 'ne' | 'se' | 'sw';
type InteractionMode = 'idle' | 'move' | 'resize' | 'rotate' | 'control-point';
type CreationKind = 'rect' | 'oval' | 'line' | 'triangle' | 'quadratic' | 'cubic' | 'path';

interface InteractionState {
  mode: InteractionMode;
  shapeId: string | null;
  pointerId: number | null;
  startPointer: Point2D;
  startShape: Shape | null;
  startSnapshot: ShapeSnapshot | null;
  hasChanges: boolean;
  resizeHandle: ResizeHandle | null;
  resizeGrabOffset: Point2D;
  controlPointIndex: number | null;
  rotateStartAngle: number;
  rotateStartRotation: number;
}

interface ShapeControlApi {
  getControlPoints: () => Point2D[];
  setControlPoint: (index: number, point: Point2D) => void;
  addPointLocal?: (point: Point2D, insertAtIndex?: number) => void;
  removePoint?: (index: number) => void;
}

function pointDistance(a: Point2D, b: Point2D) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function shapeTypeLabel(shape: Shape) {
  if (shape instanceof Rect) return 'Прямоугольник';
  if (shape instanceof Oval) return 'Овал';
  if (shape instanceof Line) return 'Линия';
  if (shape instanceof Triangle) return 'Треугольник';
  if (shape instanceof QuadraticBezier) return 'Квадратичная Безье';
  if (shape instanceof CubicBezier) return 'Кубическая Безье';
  if (shape instanceof PathBezier) return 'Кривая Безье';
  return shape.constructor.name;
}

function isControlEditable(shape: Shape): shape is Shape & ShapeControlApi {
  const api = shape as unknown as Partial<ShapeControlApi>;
  return typeof api.getControlPoints === 'function' && typeof api.setControlPoint === 'function';
}

function isPathBezier(shape: Shape): shape is PathBezier {
  return shape instanceof PathBezier;
}

function createIdleInteractionState(): InteractionState {
  return {
    mode: 'idle',
    shapeId: null,
    pointerId: null,
    startPointer: { x: 0, y: 0 },
    startShape: null,
    startSnapshot: null,
    hasChanges: false,
    resizeHandle: null,
    resizeGrabOffset: { x: 0, y: 0 },
    controlPointIndex: null,
    rotateStartAngle: 0,
    rotateStartRotation: 0,
  };
}

function baseShapeOptions(shape: Shape) {
  return {
    id: shape.id,
    transform: { ...shape.transform },
    fillStyle: shape.fillStyle,
    fillOpacity: shape.fillOpacity,
    strokeStyle: shape.strokeStyle,
    strokeWidth: shape.strokeWidth,
    strokeOpacity: shape.strokeOpacity,
  };
}

function serializeShape(shape: Shape): SavedShape {
  if (shape instanceof Rect) {
    return {
      type: 'rect',
      ...baseShapeOptions(shape),
      width: shape.width,
      height: shape.height,
    };
  }

  if (shape instanceof Oval) {
    return {
      type: 'oval',
      ...baseShapeOptions(shape),
      rx: shape.rx,
      ry: shape.ry,
    };
  }

  if (shape instanceof Line) {
    return {
      type: 'line',
      ...baseShapeOptions(shape),
      startX: shape.startX,
      startY: shape.startY,
      endX: shape.endX,
      endY: shape.endY,
    };
  }

  if (shape instanceof Triangle) {
    return {
      type: 'triangle',
      ...baseShapeOptions(shape),
      points: shape.getControlPoints(),
    };
  }

  if (shape instanceof QuadraticBezier) {
    return {
      type: 'quadraticBezier',
      ...baseShapeOptions(shape),
      flatness: shape.flatness,
      points: shape.getControlPoints(),
    };
  }

  if (shape instanceof CubicBezier) {
    return {
      type: 'cubicBezier',
      ...baseShapeOptions(shape),
      flatness: shape.flatness,
      points: shape.getControlPoints(),
    };
  }

  if (shape instanceof PathBezier) {
    return {
      type: 'pathBezier',
      ...baseShapeOptions(shape),
      flatness: shape.flatness,
      closed: shape.closed,
      mode: shape.mode,
      points: shape.getControlPoints(),
    };
  }

  return {
    type: 'pathBezier',
    ...baseShapeOptions(shape),
    flatness: 8,
    closed: false,
    mode: 'polyline',
    points: [],
  };
}

function deserializeShape(savedShape: SavedShape): Shape {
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
      return new Rect(savedShape.width, savedShape.height, options);
    case 'oval':
      return new Oval(savedShape.rx, savedShape.ry, options);
    case 'line':
      return new Line(savedShape.startX, savedShape.startY, savedShape.endX, savedShape.endY, options);
    case 'triangle':
      return new Triangle(savedShape.points[0], savedShape.points[1], savedShape.points[2], options);
    case 'quadraticBezier':
      return new QuadraticBezier(savedShape.points[0], savedShape.points[1], savedShape.points[2], {
        ...options,
        flatness: savedShape.flatness,
      });
    case 'cubicBezier':
      return new CubicBezier(savedShape.points[0], savedShape.points[1], savedShape.points[2], savedShape.points[3], {
        ...options,
        flatness: savedShape.flatness,
      });
    case 'pathBezier':
    default:
      return new PathBezier(savedShape.points, {
        ...options,
        flatness: savedShape.flatness,
        closed: savedShape.closed,
        mode: savedShape.mode,
      });
  }
}

function hydrateSavedShapes(savedShapes: SavedShape[]) {
  return savedShapes.map((savedShape) => deserializeShape(savedShape));
}

function getCanvasPoint(canvas: HTMLCanvasElement, event: PointerEvent) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;

  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY,
  };
}

function getLocalCorners(bounds: Bounds) {
  return [
    { x: bounds.minX, y: bounds.minY },
    { x: bounds.maxX, y: bounds.minY },
    { x: bounds.maxX, y: bounds.maxY },
    { x: bounds.minX, y: bounds.maxY },
  ];
}

function getHandlePoint(bounds: Bounds, handle: ResizeHandle): Point2D {
  switch (handle) {
    case 'nw':
      return { x: bounds.minX, y: bounds.minY };
    case 'ne':
      return { x: bounds.maxX, y: bounds.minY };
    case 'se':
      return { x: bounds.maxX, y: bounds.maxY };
    case 'sw':
    default:
      return { x: bounds.minX, y: bounds.maxY };
  }
}

function getOppositeHandle(handle: ResizeHandle): ResizeHandle {
  switch (handle) {
    case 'nw':
      return 'se';
    case 'ne':
      return 'sw';
    case 'se':
      return 'nw';
    case 'sw':
    default:
      return 'ne';
  }
}

function getResizeHandlePoint(shape: Shape, handle: ResizeHandle) {
  const bounds = shape.getLocalBounds();
  const localPoint = getHandlePoint(bounds, handle);
  return shape.transformPointToDevice(localPoint.x, localPoint.y);
}

function createInitialShapes(): Shape[] {
  return [
    new Rect(220, 140, {
      transform: { x: 250, y: 190, rotation: -0.18 },
      fillStyle: '#f97316',
      fillOpacity: 0.92,
      strokeStyle: '#111827',
      strokeWidth: 4,
    }),
    Line.fromEndpoints(90, 440, 310, 510, {
      strokeStyle: '#a855f7',
      strokeWidth: 10,
    }),
    new Oval(92, 54, {
      transform: { x: 610, y: 240, rotation: 0.35 },
      fillStyle: '#22c55e',
      fillOpacity: 0.82,
      strokeStyle: '#14532d',
      strokeWidth: 4,
    }),
    new Triangle(
      { x: 850, y: 120 },
      { x: 770, y: 320 },
      { x: 960, y: 320 },
      {
        fillStyle: '#f43f5e',
        fillOpacity: 0.85,
        strokeStyle: '#881337',
        strokeWidth: 4,
      },
    ),
    new QuadraticBezier(
      { x: 90, y: 560 },
      { x: 240, y: 430 },
      { x: 380, y: 560 },
      {
        strokeStyle: '#0ea5e9',
        strokeWidth: 6,
        flatness: 6,
      },
    ),
    new CubicBezier(
      { x: 470, y: 560 },
      { x: 560, y: 400 },
      { x: 690, y: 700 },
      { x: 780, y: 560 },
      {
        strokeStyle: '#8b5cf6',
        strokeWidth: 6,
        flatness: 6,
      },
    ),
    new PathBezier(
      [
        { x: 860, y: 470 },
        { x: 930, y: 410 },
        { x: 1000, y: 470 },
        { x: 1040, y: 560 },
        { x: 980, y: 620 },
        { x: 900, y: 590 },
      ],
      {
        mode: 'catmull',
        closed: true,
        strokeStyle: '#14b8a6',
        strokeWidth: 5,
        flatness: 6,
      },
    ),
  ];
}

function createShapeForKind(kind: CreationKind, index: number): Shape {
  const offsetX = 560 + (index % 4) * 34;
  const offsetY = 300 + (index % 3) * 26;

  switch (kind) {
    case 'rect':
      return new Rect(180, 120, {
        transform: { x: offsetX, y: offsetY, rotation: (index % 5) * 0.08 },
        fillStyle: '#f59e0b',
        fillOpacity: 0.86,
        strokeStyle: '#78350f',
        strokeWidth: 4,
      });
    case 'oval':
      return new Oval(90, 66, {
        transform: { x: offsetX, y: offsetY, rotation: (index % 5) * 0.12 },
        fillStyle: '#10b981',
        fillOpacity: 0.82,
        strokeStyle: '#064e3b',
        strokeWidth: 4,
      });
    case 'line':
      return Line.fromEndpoints(offsetX - 95, offsetY - 26, offsetX + 105, offsetY + 34, {
        strokeStyle: '#ec4899',
        strokeWidth: 10,
      });
    case 'triangle':
      return new Triangle(
        { x: offsetX - 100, y: offsetY + 70 },
        { x: offsetX, y: offsetY - 90 },
        { x: offsetX + 110, y: offsetY + 70 },
        {
          fillStyle: '#ef4444',
          fillOpacity: 0.86,
          strokeStyle: '#7f1d1d',
          strokeWidth: 4,
        },
      );
    case 'quadratic':
      return new QuadraticBezier(
        { x: offsetX - 120, y: offsetY + 50 },
        { x: offsetX, y: offsetY - 110 },
        { x: offsetX + 120, y: offsetY + 50 },
        {
          strokeStyle: '#0ea5e9',
          strokeWidth: 6,
          flatness: 6,
        },
      );
    case 'cubic':
      return new CubicBezier(
        { x: offsetX - 120, y: offsetY + 50 },
        { x: offsetX - 40, y: offsetY - 120 },
        { x: offsetX + 50, y: offsetY + 120 },
        { x: offsetX + 130, y: offsetY + 50 },
        {
          strokeStyle: '#8b5cf6',
          strokeWidth: 6,
          flatness: 6,
        },
      );
    case 'path':
    default:
      return new PathBezier(
        [
          { x: offsetX - 120, y: offsetY + 20 },
          { x: offsetX - 60, y: offsetY - 100 },
          { x: offsetX + 20, y: offsetY - 20 },
          { x: offsetX + 100, y: offsetY + 80 },
          { x: offsetX + 150, y: offsetY + 10 },
          { x: offsetX + 30, y: offsetY + 110 },
        ],
        {
          mode: 'catmull',
          closed: false,
          strokeStyle: '#14b8a6',
          strokeWidth: 5,
          flatness: 6,
        },
      );
  }
}

function cloneShapes(shapes: Shape[]): Shape[] {
  return shapes.map((shape) => shape.clone());
}

function applyResize(shape: Shape, startShape: Shape, handle: ResizeHandle, pointer: Point2D) {
  const bounds = startShape.getLocalBounds();
  const localWidth = Math.max(bounds.maxX - bounds.minX, 1e-6);
  const localHeight = Math.max(bounds.maxY - bounds.minY, 1e-6);
  const anchor = getHandlePoint(bounds, getOppositeHandle(handle));
  const pointerLocal = startShape.transformPointToLocal(pointer.x, pointer.y);
  const deltaX = pointerLocal.x - anchor.x;
  const deltaY = pointerLocal.y - anchor.y;
  const handleLocal = getHandlePoint(bounds, handle);
  const handleDeltaX = handleLocal.x - anchor.x;
  const handleDeltaY = handleLocal.y - anchor.y;
  const scaleX = Math.abs(handleDeltaX) > 1e-6 ? deltaX / handleDeltaX : startShape.transform.scaleX;
  const scaleY = Math.abs(handleDeltaY) > 1e-6 ? deltaY / handleDeltaY : startShape.transform.scaleY;
  const minScaleX = MIN_DIMENSION / localWidth;
  const minScaleY = MIN_DIMENSION / localHeight;
  const signX = Math.sign(scaleX) || Math.sign(handleDeltaX) || 1;
  const signY = Math.sign(scaleY) || Math.sign(handleDeltaY) || 1;
  const clampedScaleX = Math.abs(scaleX) < minScaleX ? signX * minScaleX : scaleX;
  const clampedScaleY = Math.abs(scaleY) < minScaleY ? signY * minScaleY : scaleY;
  const anchorDevice = startShape.transformPointToDevice(anchor.x, anchor.y);
  const transformedAnchor = mat3.transformPoint(
    mat3.fromTransform(0, 0, startShape.transform.rotation, clampedScaleX, clampedScaleY),
    anchor.x,
    anchor.y,
  );

  shape.transform.rotation = startShape.transform.rotation;
  shape.transform.scaleX = clampedScaleX;
  shape.transform.scaleY = clampedScaleY;
  shape.transform.x = anchorDevice.x - transformedAnchor.x;
  shape.transform.y = anchorDevice.y - transformedAnchor.y;
}

function drawSelectionOverlay(renderer: RasterRenderer, shape: Shape, controlPoints: Point2D[], selectedControlPointIndex: number | null) {
  const bounds = shape.getLocalBounds();
  const corners = getLocalCorners(bounds).map((point) => shape.transformPointToDevice(point.x, point.y));
  const topCenterLocal = { x: (bounds.minX + bounds.maxX) / 2, y: bounds.minY };
  const rotationHandleLocal = {
    x: topCenterLocal.x,
    y: topCenterLocal.y - Math.max((bounds.maxY - bounds.minY) * 0.25, ROTATE_HANDLE_DISTANCE / 2),
  };
  const rotationHandle = shape.transformPointToDevice(rotationHandleLocal.x, rotationHandleLocal.y);
  const topCenter = shape.transformPointToDevice(topCenterLocal.x, topCenterLocal.y);
  const outlineColor = hexToRGBA('#ef4444', 255);
  const handleFill = hexToRGBA('#f8fafc', 255);
  const handleStroke = hexToRGBA('#ef4444', 255);
  const pointFill = hexToRGBA('#0ea5e9', 255);
  const selectedPointFill = hexToRGBA('#f43f5e', 255);

  for (let index = 0; index < corners.length; index += 1) {
    const p1 = corners[index];
    const p2 = corners[(index + 1) % corners.length];
    renderer.drawLine(p1.x, p1.y, p2.x, p2.y, outlineColor);
  }

  renderer.drawLine(topCenter.x, topCenter.y, rotationHandle.x, rotationHandle.y, outlineColor);
  renderer.fillCircle(rotationHandle.x, rotationHandle.y, HANDLE_RADIUS, handleFill);
  renderer.fillCircle(topCenter.x, topCenter.y, 3, outlineColor);

  for (const corner of corners) {
    renderer.fillCircle(corner.x, corner.y, HANDLE_RADIUS, handleFill);
    renderer.fillCircle(corner.x, corner.y, 2, handleStroke);
  }

  for (let index = 0; index < controlPoints.length; index += 1) {
    const point = shape.transformPointToDevice(controlPoints[index].x, controlPoints[index].y);
    const fill = index === selectedControlPointIndex ? selectedPointFill : pointFill;
    renderer.fillCircle(point.x, point.y, CONTROL_POINT_RADIUS, fill);
    renderer.fillCircle(point.x, point.y, 2, hexToRGBA('#ffffff', 255));
  }
}

function findSelectedControlPoint(shape: Shape, pointer: Point2D) {
  if (!isControlEditable(shape)) {
    return null;
  }

  const controlPoints = shape.getControlPoints();
  for (let index = controlPoints.length - 1; index >= 0; index -= 1) {
    const point = shape.transformPointToDevice(controlPoints[index].x, controlPoints[index].y);
    if (pointDistance(point, pointer) <= CONTROL_POINT_RADIUS + 8) {
      return index;
    }
  }

  return null;
}

function findHandleHit(shape: Shape, pointer: Point2D) {
  const bounds = shape.getLocalBounds();
  const handles: Array<{ kind: ResizeHandle; point: Point2D }> = [
    { kind: 'nw', point: shape.transformPointToDevice(bounds.minX, bounds.minY) },
    { kind: 'ne', point: shape.transformPointToDevice(bounds.maxX, bounds.minY) },
    { kind: 'se', point: shape.transformPointToDevice(bounds.maxX, bounds.maxY) },
    { kind: 'sw', point: shape.transformPointToDevice(bounds.minX, bounds.maxY) },
  ];
  const topCenterLocal = { x: (bounds.minX + bounds.maxX) / 2, y: bounds.minY };
  const rotationHandle = shape.transformPointToDevice(topCenterLocal.x, topCenterLocal.y - Math.max((bounds.maxY - bounds.minY) * 0.25, ROTATE_HANDLE_DISTANCE / 2));

  for (const handle of handles) {
    if (pointDistance(handle.point, pointer) <= HANDLE_RADIUS + 10) {
      return { kind: 'resize' as const, handle: handle.kind };
    }
  }

  if (pointDistance(rotationHandle, pointer) <= HANDLE_RADIUS + 10) {
    return { kind: 'rotate' as const, handle: null };
  }

  return null;
}

const Editor = () => {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const [projectName, setProjectName] = useState<string>('Проект');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<RasterRenderer | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const layersListRef = useRef<HTMLDivElement>(null);
  const detailsPanelRef = useRef<HTMLDivElement>(null);
  const shapesStateRef = useRef<Shape[]>(createInitialShapes());
  const selectedShapeIdRef = useRef<string | null>(null);
  const selectedControlPointIndexRef = useRef<number | null>(null);
  const historyRef = useRef<ShapeSnapshot[]>([]);
  const redoRef = useRef<ShapeSnapshot[]>([]);
  const interactionRef = useRef<InteractionState>(createIdleInteractionState());

  const [shapes, setShapes] = useState<Shape[]>(() => shapesStateRef.current);
  const [lineAlg, setLineAlg] = useState<LineAlg>('bresenham');
  const [selectedShapeId, setSelectedShapeId] = useState<string | null>(null);
  const [selectedControlPointIndex, setSelectedControlPointIndex] = useState<number | null>(null);
  const [interactionMode, setInteractionMode] = useState<InteractionMode>('idle');

  const cancelInteraction = () => {
    interactionRef.current = createIdleInteractionState();
    setInteractionMode('idle');
    setSelectedControlPointIndex(null);
  };

  const captureSnapshot = (): ShapeSnapshot => ({
    shapes: cloneShapes(shapesStateRef.current),
    selectedShapeId: selectedShapeIdRef.current,
    selectedControlPointIndex: selectedControlPointIndexRef.current,
  });

  const restoreSnapshot = (snapshot: ShapeSnapshot) => {
    cancelInteraction();
    shapesStateRef.current = cloneShapes(snapshot.shapes);
    setShapes([...shapesStateRef.current]);
    setSelectedShapeId(snapshot.selectedShapeId);
    setSelectedControlPointIndex(snapshot.selectedControlPointIndex);
    setInteractionMode('idle');
  };

  const pushHistory = () => {
    historyRef.current = [...historyRef.current, captureSnapshot()].slice(-MAX_HISTORY_STEPS);
    redoRef.current = [];
  };

  const undo = () => {
    const previous = historyRef.current.pop();
    if (!previous) {
      return;
    }

    redoRef.current = [captureSnapshot(), ...redoRef.current].slice(0, MAX_HISTORY_STEPS);
    restoreSnapshot(previous);
  };

  const redo = () => {
    const next = redoRef.current.shift();
    if (!next) {
      return;
    }

    historyRef.current = [...historyRef.current, captureSnapshot()].slice(-MAX_HISTORY_STEPS);
    restoreSnapshot(next);
  };

  const saveProject = () => {
    if (!id) {
      return;
    }

    const savedShapes = shapesStateRef.current.map((shape) => serializeShape(shape));
    const savedProjects = localStorage.getItem(STORAGE_KEY);
    let projects: Project[] = [];

    if (savedProjects) {
      try {
        projects = JSON.parse(savedProjects) as Project[];
      } catch {
        projects = [];
      }
    }

    const nextProjects = projects.some((project) => project.id === id)
      ? projects.map((project) => (
          project.id === id
            ? { ...project, name: projectName, date: new Date().toLocaleDateString('ru-RU'), shapes: savedShapes }
            : project
        ))
      : [...projects, {
          id,
          name: projectName,
          date: new Date().toLocaleDateString('ru-RU'),
          shapes: savedShapes,
        }];

    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextProjects));
  };

  useEffect(() => {
    const nameFromState = (location.state as { projectName?: string } | null)?.projectName;
    if (nameFromState) {
      setProjectName(nameFromState);
      return;
    }

    if (!id) {
      return;
    }

    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) {
      setProjectName(`Проект ${id}`);
      return;
    }

    try {
      const projects: Project[] = JSON.parse(saved);
      const project = projects.find((item) => item.id === id);
      if (project?.shapes?.length) {
        const restoredShapes = hydrateSavedShapes(project.shapes);
        shapesStateRef.current = restoredShapes;
        setShapes([...restoredShapes]);
      }

      setProjectName(project?.name ?? `Проект ${id}`);
    } catch {
      setProjectName(`Проект ${id}`);
    }
  }, [id, location.state]);

  useEffect(() => {
    selectedShapeIdRef.current = selectedShapeId;
  }, [selectedShapeId]);

  useEffect(() => {
    selectedControlPointIndexRef.current = selectedControlPointIndex;
  }, [selectedControlPointIndex]);

  useEffect(() => {
    if (rendererRef.current) {
      rendererRef.current.setLineAlgorithm(lineAlg);
    }
  }, [lineAlg]);

  const syncShapes = () => {
    setShapes([...shapesStateRef.current]);
  };

  const selectShape = (shapeId: string | null) => {
    setSelectedShapeId(shapeId);
    setSelectedControlPointIndex(null);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    canvas.width = CANVAS_WIDTH;
    canvas.height = CANVAS_HEIGHT;

    const renderer = new RasterRenderer(canvas);
    renderer.setLineAlgorithm(lineAlg);
    rendererRef.current = renderer;

    const ro = new ResizeObserver(() => {
      renderer.resize();
    });

    if (containerRef.current) {
      ro.observe(containerRef.current);
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (event.button !== 0) {
        return;
      }

      const target = event.currentTarget as HTMLCanvasElement;
      const pointer = getCanvasPoint(target, event);
      const selectedShape = shapesStateRef.current.find((shape) => shape.id === selectedShapeIdRef.current) ?? null;

      if (selectedShape) {
        const controlPointIndex = findSelectedControlPoint(selectedShape, pointer);
        if (controlPointIndex !== null) {
          setSelectedControlPointIndex(controlPointIndex);
          interactionRef.current = {
            mode: 'control-point',
            shapeId: selectedShape.id,
            pointerId: event.pointerId,
            startPointer: pointer,
            startShape: selectedShape.clone(),
            startSnapshot: captureSnapshot(),
            hasChanges: false,
            resizeHandle: null,
            resizeGrabOffset: { x: 0, y: 0 },
            controlPointIndex,
            rotateStartAngle: 0,
            rotateStartRotation: 0,
          };
          setInteractionMode('control-point');
          target.setPointerCapture(event.pointerId);
          return;
        }

        const handleHit = findHandleHit(selectedShape, pointer);
        if (handleHit?.kind === 'resize' && handleHit.handle) {
          setSelectedControlPointIndex(null);
          const handlePoint = getResizeHandlePoint(selectedShape, handleHit.handle);
          interactionRef.current = {
            mode: 'resize',
            shapeId: selectedShape.id,
            pointerId: event.pointerId,
            startPointer: pointer,
            startShape: selectedShape.clone(),
            startSnapshot: captureSnapshot(),
            hasChanges: false,
            resizeHandle: handleHit.handle,
            resizeGrabOffset: { x: pointer.x - handlePoint.x, y: pointer.y - handlePoint.y },
            controlPointIndex: null,
            rotateStartAngle: 0,
            rotateStartRotation: 0,
          };
          setInteractionMode('resize');
          target.setPointerCapture(event.pointerId);
          return;
        }

        if (handleHit?.kind === 'rotate') {
          const center = selectedShape.getCenter();
          setSelectedControlPointIndex(null);
          interactionRef.current = {
            mode: 'rotate',
            shapeId: selectedShape.id,
            pointerId: event.pointerId,
            startPointer: pointer,
            startShape: selectedShape.clone(),
            startSnapshot: captureSnapshot(),
            hasChanges: false,
            resizeHandle: null,
            resizeGrabOffset: { x: 0, y: 0 },
            controlPointIndex: null,
            rotateStartAngle: Math.atan2(pointer.y - center.y, pointer.x - center.x),
            rotateStartRotation: selectedShape.transform.rotation,
          };
          setInteractionMode('rotate');
          target.setPointerCapture(event.pointerId);
          return;
        }
      }

      for (let index = shapesStateRef.current.length - 1; index >= 0; index -= 1) {
        const shape = shapesStateRef.current[index];
        if (shape.hitTest(pointer.x, pointer.y)) {
          selectShape(shape.id);
          interactionRef.current = {
            mode: 'move',
            shapeId: shape.id,
            pointerId: event.pointerId,
            startPointer: pointer,
            startShape: shape.clone(),
            startSnapshot: captureSnapshot(),
            hasChanges: false,
            resizeHandle: null,
            resizeGrabOffset: { x: 0, y: 0 },
            controlPointIndex: null,
            rotateStartAngle: 0,
            rotateStartRotation: 0,
          };
          setInteractionMode('move');
          target.setPointerCapture(event.pointerId);
          return;
        }
      }

      selectShape(null);
      interactionRef.current = {
        mode: 'idle',
        shapeId: null,
        pointerId: null,
        startPointer: pointer,
        startShape: null,
        startSnapshot: null,
        hasChanges: false,
        resizeHandle: null,
        resizeGrabOffset: { x: 0, y: 0 },
        controlPointIndex: null,
        rotateStartAngle: 0,
        rotateStartRotation: 0,
      };
      setInteractionMode('idle');
    };

    const handlePointerMove = (event: PointerEvent) => {
      const interaction = interactionRef.current;
      if (interaction.pointerId !== event.pointerId || interaction.mode === 'idle' || !interaction.startShape) {
        return;
      }

      const pointer = getCanvasPoint(canvas, event);
      const shape = shapesStateRef.current.find((item) => item.id === interaction.shapeId) ?? null;
      if (!shape) {
        return;
      }

      if (interaction.mode === 'move') {
        shape.transform.x = interaction.startShape.transform.x + (pointer.x - interaction.startPointer.x);
        shape.transform.y = interaction.startShape.transform.y + (pointer.y - interaction.startPointer.y);
        interaction.hasChanges = true;
      } else if (interaction.mode === 'resize' && interaction.resizeHandle) {
        applyResize(shape, interaction.startShape, interaction.resizeHandle, {
          x: pointer.x - interaction.resizeGrabOffset.x,
          y: pointer.y - interaction.resizeGrabOffset.y,
        });
        interaction.hasChanges = true;
      } else if (interaction.mode === 'rotate') {
        const center = interaction.startShape.getCenter();
        const currentAngle = Math.atan2(pointer.y - center.y, pointer.x - center.x);
        shape.transform.rotation = interaction.rotateStartRotation + (currentAngle - interaction.rotateStartAngle);
        interaction.hasChanges = true;
      } else if (interaction.mode === 'control-point' && interaction.controlPointIndex !== null) {
        if (isControlEditable(shape)) {
          const localPoint = shape.transformPointToLocal(pointer.x, pointer.y);
          shape.setControlPoint(interaction.controlPointIndex, localPoint);
          interaction.hasChanges = true;
        }
      }

      syncShapes();
    };

    const finishInteraction = (event: PointerEvent) => {
      const interaction = interactionRef.current;
      if (interaction.pointerId !== event.pointerId) {
        return;
      }

      if (interaction.hasChanges && interaction.startSnapshot) {
        historyRef.current = [...historyRef.current, interaction.startSnapshot].slice(-MAX_HISTORY_STEPS);
        redoRef.current = [];
      }

      interactionRef.current = createIdleInteractionState();
      setInteractionMode('idle');
      syncShapes();

      if (canvas.hasPointerCapture(event.pointerId)) {
        canvas.releasePointerCapture(event.pointerId);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) {
          redo();
        } else {
          undo();
        }
        return;
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
        event.preventDefault();
        redo();
        return;
      }

      if (event.key === 'Delete' || event.key === 'Backspace') {
        if (selectedShapeIdRef.current) {
          pushHistory();
          shapesStateRef.current = shapesStateRef.current.filter((shape) => shape.id !== selectedShapeIdRef.current);
          syncShapes();
          selectShape(null);
        }
      }

      if (event.key === 'Escape') {
        selectShape(null);
      }
    };

    canvas.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', finishInteraction);
    window.addEventListener('pointercancel', finishInteraction);
    window.addEventListener('keydown', handleKeyDown);

    let raf = 0;
    const frame = () => {
      const currentRenderer = rendererRef.current;
      if (currentRenderer) {
        currentRenderer.beginFrame(true);

        for (const shape of shapesStateRef.current) {
          shape.drawRaster(currentRenderer);
          if (shape.id === selectedShapeIdRef.current) {
            const highlight = shape.clone();
            highlight.fillOpacity = 0;
            highlight.strokeStyle = '#ef4444';
            highlight.strokeOpacity = 1;
            highlight.strokeWidth = shape.strokeWidth + 4;
            highlight.drawRaster(currentRenderer);

            const controlPoints = isControlEditable(shape) ? shape.getControlPoints() : [];
            drawSelectionOverlay(currentRenderer, shape, controlPoints, selectedControlPointIndexRef.current);
          }
        }

        currentRenderer.commit();
      }

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);

    pushHistory();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', finishInteraction);
      window.removeEventListener('pointercancel', finishInteraction);
      window.removeEventListener('keydown', handleKeyDown);
      renderer.dispose();
    };
  }, []);

  const selectedShape = shapes.find((shape) => shape.id === selectedShapeId) ?? null;
  const selectedShapeIndex = selectedShape ? shapes.findIndex((shape) => shape.id === selectedShape.id) : -1;

  const createShape = (kind: CreationKind) => {
    pushHistory();
    const shape = createShapeForKind(kind, shapesStateRef.current.length);
    shapesStateRef.current = [...shapesStateRef.current, shape];
    syncShapes();
    selectShape(shape.id);
  };

  const moveSelectedShape = (direction: 'up' | 'down' | 'top' | 'bottom') => {
    if (!selectedShapeIdRef.current) {
      return;
    }

    const index = shapesStateRef.current.findIndex((shape) => shape.id === selectedShapeIdRef.current);
    if (index === -1) {
      return;
    }

    pushHistory();
    const nextShapes = [...shapesStateRef.current];
    const [shape] = nextShapes.splice(index, 1);

    if (direction === 'up') {
      nextShapes.splice(Math.max(index - 1, 0), 0, shape);
    } else if (direction === 'down') {
      nextShapes.splice(Math.min(index + 1, nextShapes.length), 0, shape);
    } else if (direction === 'top') {
      nextShapes.push(shape);
    } else {
      nextShapes.unshift(shape);
    }

    shapesStateRef.current = nextShapes;
    syncShapes();
  };

  const deleteSelectedShape = () => {
    if (!selectedShapeIdRef.current) {
      return;
    }

    pushHistory();
    shapesStateRef.current = shapesStateRef.current.filter((shape) => shape.id !== selectedShapeIdRef.current);
    syncShapes();
    selectShape(null);
  };

  const addPathPoint = () => {
    if (!selectedShape || !isPathBezier(selectedShape)) {
      return;
    }

    pushHistory();
    const points = selectedShape.getControlPoints();
    const last = points[points.length - 1] ?? { x: 0, y: 0 };
    selectedShape.addPointLocal?.({ x: last.x + 40, y: last.y + 10 });
    syncShapes();
  };

  const removePathPoint = () => {
    if (!selectedShape || !isPathBezier(selectedShape) || selectedControlPointIndex === null) {
      return;
    }

    if (selectedShape.getControlPoints().length <= 2) {
      return;
    }

    pushHistory();
    selectedShape.removePoint?.(selectedControlPointIndex);
    setSelectedControlPointIndex(null);
    syncShapes();
  };

  const renderCreateButton = (kind: CreationKind, label: string) => (
    <button type="button" onClick={() => createShape(kind)} className="editor-chip-button">
      {label}
    </button>
  );

  const handleLayersWheel = (event: WheelEvent<HTMLDivElement>) => {
    const list = layersListRef.current;
    if (!list) {
      return;
    }

    if (list.scrollHeight <= list.clientHeight) {
      return;
    }

    event.preventDefault();
    list.scrollTop += event.deltaY;
  };

  const handleDetailsWheel = (event: WheelEvent<HTMLDivElement>) => {
    const panel = detailsPanelRef.current;
    if (!panel) {
      return;
    }

    if (panel.scrollHeight <= panel.clientHeight) {
      return;
    }

    event.preventDefault();
    panel.scrollTop += event.deltaY;
  };

  return (
    <div className="editor-shell">
      <header className="editor-header">
        <div className="editor-header-side editor-header-side--left">
          <button type="button" className="editor-button editor-button--solid" onClick={saveProject}>
            Сохранить
          </button>
        </div>

        <div className="editor-header-title">{projectName}</div>

        <div className="editor-header-side editor-header-side--right">
          <button type="button" className="editor-button" onClick={undo}>
            Шаг назад
          </button>
          <button type="button" className="editor-button" onClick={redo}>
            Шаг вперед
          </button>
        </div>
      </header>

      <section className="editor-toolbar">
        <div className="editor-toolbar-group editor-toolbar-group--left">
          <Link to="/" className="editor-button editor-link-button">
            Галерея
          </Link>
          <Link to="/" className="editor-button editor-link-button">
            Назад
          </Link>
        </div>

        <div className="editor-toolbar-group editor-toolbar-group--center">
          {renderCreateButton('rect', 'Прямоугольник')}
          {renderCreateButton('oval', 'Овал')}
          {renderCreateButton('line', 'Линия')}
          {renderCreateButton('triangle', 'Треугольник')}
          {renderCreateButton('quadratic', 'Квадратичная безье')}
          {renderCreateButton('cubic', 'Кубическая безье')}
          {renderCreateButton('path', 'Кривая безье')}
          <button type="button" onClick={deleteSelectedShape} disabled={!selectedShape} className="editor-button editor-button--danger">
            Удалить
          </button>
        </div>

        <div className="editor-toolbar-group editor-toolbar-group--right editor-toolbar-group--actions">
          <button type="button" onClick={() => moveSelectedShape('down')} disabled={!selectedShape || selectedShapeIndex === shapes.length - 1} className="editor-button">
            Выше
          </button>
          <button type="button" onClick={() => moveSelectedShape('up')} disabled={!selectedShape || selectedShapeIndex <= 0} className="editor-button">
            Ниже
          </button>
          <button type="button" onClick={() => moveSelectedShape('top')} disabled={!selectedShape || selectedShapeIndex === shapes.length - 1} className="editor-button">
            Наверх
          </button>
          <button type="button" onClick={() => moveSelectedShape('bottom')} disabled={!selectedShape || selectedShapeIndex <= 0} className="editor-button">
            Вниз
          </button>
        </div>
      </section>

      <section className="editor-workspace">
        <main ref={containerRef} className="editor-canvas-area">
          <canvas
            ref={canvasRef}
            className="editor-canvas"
            style={{ touchAction: 'none' }}
          />
        </main>

        <aside className="editor-sidebar">
          <section className="editor-panel editor-panel--layers" onWheel={handleLayersWheel}>
            <h3 className="editor-panel-title">Слои</h3>
            <div ref={layersListRef} className="editor-layer-list">
              {shapes.map((shape) => (
                <button
                  key={shape.id}
                  type="button"
                  onClick={() => selectShape(shape.id)}
                  className={`editor-layer-item ${shape.id === selectedShapeId ? 'is-selected' : ''}`}
                >
                  {shapeTypeLabel(shape)}
                </button>
              ))}
            </div>
          </section>

          {selectedShape && isPathBezier(selectedShape) && (
            <section className="editor-panel editor-panel--path">
              <h3 className="editor-panel-title">Путевые точки</h3>
              <div className="editor-path-actions">
                <button type="button" onClick={addPathPoint} className="editor-button editor-button--small">
                  Добавить
                </button>
                <button type="button" onClick={removePathPoint} disabled={selectedControlPointIndex === null} className="editor-button editor-button--small editor-button--danger">
                  Удалить
                </button>
              </div>
            </section>
          )}

          <section ref={detailsPanelRef} className="editor-panel editor-panel--details" onWheel={handleDetailsWheel}>
            <div className="editor-status-grid">
              <div className="editor-status-title">Состояние</div>
              <div className="editor-status-value">{interactionMode}</div>
              <div className="editor-status-label">Объект</div>
              <div className="editor-status-text">{selectedShape ? shapeTypeLabel(selectedShape) : 'нет'}</div>
              <div className="editor-status-label">Слой</div>
              <div className="editor-status-text">{selectedShapeIndex >= 0 ? `${selectedShapeIndex + 1} из ${shapes.length}` : 'нет'}</div>
            </div>

            <div className="editor-info-block">
              <div className="editor-info-title">Алгоритм отрисовки линий</div>
              <select
                value={lineAlg}
                onChange={(event) => setLineAlg(event.target.value as LineAlg)}
                className="editor-select"
              >
                <option value="bresenham">Брезенхем (быстро)</option>
                <option value="wu">Ву - антиалиасинг (качество)</option>
              </select>
              <p className="editor-info-text">
                {lineAlg === 'bresenham' ? 'Четкие линии с ступенчатым эффектом' : 'Мягкие сглаженные линии без артефактов'}
              </p>
            </div>

            <div className="editor-info-block editor-info-block--compact">
              <div className="editor-info-title">Информация</div>
              <div className="editor-info-text">DPR: {window.devicePixelRatio.toFixed(2)}</div>
              <div className="editor-info-text">Выбрана фигура: {selectedShape ? shapeTypeLabel(selectedShape) : 'нет'}</div>
              <div className="editor-info-text">Количество фигур: {shapes.length}</div>
            </div>
          </section>
        </aside>
      </section>
    </div>
  );
};

export default Editor;
