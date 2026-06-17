import { BaseDirectory, join } from '@tauri-apps/api/path';
import { exists, mkdir, readDir, readTextFile, writeTextFile } from '@tauri-apps/plugin-fs';
import type { LineAlg } from './raster/RasterRenderer';
import type { ShapeJSON } from './shapes';

const PROJECTS_FOLDER_PATH_SEGMENTS = ['VectorEngine', 'projects'];
const INDEX_FILE_NAME = 'index.json';

export interface ProjectMetadata {
  id: string;
  name: string;
  date: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectFile extends ProjectMetadata {
  lineAlg: LineAlg;
  shapes: ShapeJSON[];
}

const FALLBACK_STORAGE_KEY = 'vectoreditor-projects';

function isTauriAvailable() {
  return typeof window !== 'undefined' && typeof (window as any).__TAURI__ !== 'undefined';
}

async function getProjectsFolderPath() {
  return await join(...PROJECTS_FOLDER_PATH_SEGMENTS);
}

async function getProjectFilePath(projectId: string) {
  const folder = await getProjectsFolderPath();
  return await join(folder, `${projectId}.json`);
}

async function getIndexFilePath() {
  const folder = await getProjectsFolderPath();
  return await join(folder, INDEX_FILE_NAME);
}

async function ensureProjectsDirectory() {
  const folder = await getProjectsFolderPath();
  const folderExists = await exists(folder, { baseDir: BaseDirectory.Document });
  if (!folderExists) {
    await mkdir(folder, { recursive: true, baseDir: BaseDirectory.Document });
  }
  return folder;
}

function loadProjectsFallback(): ProjectFile[] {
  const saved = window.localStorage.getItem(FALLBACK_STORAGE_KEY);
  if (!saved) {
    return [];
  }

  try {
    return JSON.parse(saved) as ProjectFile[];
  } catch {
    return [];
  }
}

function saveProjectsFallback(projects: ProjectFile[]) {
  window.localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(projects));
}

function loadIndexFallback(): ProjectMetadata[] {
  const projects = loadProjectsFallback();
  return projects.map((project) => ({
    id: project.id,
    name: project.name,
    date: project.date,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
  }));
}

export async function loadProjectIndex(): Promise<ProjectMetadata[]> {
  if (!isTauriAvailable()) {
    return loadIndexFallback();
  }

  try {
    const folder = await ensureProjectsDirectory();
    const indexPath = await getIndexFilePath();
    const indexExists = await exists(indexPath, { baseDir: BaseDirectory.Document });
    if (indexExists) {
      const contents = await readTextFile(indexPath, { baseDir: BaseDirectory.Document });
      const index = JSON.parse(contents) as ProjectMetadata[];
      return index.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }

    const entries = await readDir(folder, { baseDir: BaseDirectory.Document });
    const metadata: ProjectMetadata[] = [];

    for (const entry of entries) {
      if (!entry.isFile || entry.name === INDEX_FILE_NAME || !entry.name.endsWith('.json')) {
        continue;
      }

      const filePath = await join(folder, entry.name);
      const contents = await readTextFile(filePath, { baseDir: BaseDirectory.Document });
      const project = JSON.parse(contents) as ProjectFile;
      if (project?.id && project?.name && project?.createdAt && project?.updatedAt && project?.date) {
        metadata.push(project);
      }
    }

    return metadata.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [];
  }
}

export async function saveProject(project: ProjectFile): Promise<void> {
  if (!isTauriAvailable()) {
    const existing = loadProjectsFallback();
    const nextProjects = existing.some((item) => item.id === project.id)
      ? existing.map((item) => (item.id === project.id ? project : item))
      : [...existing, project];

    saveProjectsFallback(nextProjects);
    return;
  }

  await ensureProjectsDirectory();
  const projectPath = await getProjectFilePath(project.id);
  await writeTextFile(projectPath, JSON.stringify(project, null, 2), {
    baseDir: BaseDirectory.Document,
    create: true,
  });

  const indexPath = await getIndexFilePath();
  const indexExists = await exists(indexPath, { baseDir: BaseDirectory.Document });
  const index = indexExists
    ? JSON.parse(await readTextFile(indexPath, { baseDir: BaseDirectory.Document })) as ProjectMetadata[]
    : [];

  const nextIndex = index.some((item) => item.id === project.id)
    ? index.map((item) => (item.id === project.id ? project : item))
    : [...index, project];

  await writeTextFile(indexPath, JSON.stringify(nextIndex, null, 2), {
    baseDir: BaseDirectory.Document,
    create: true,
  });
}

export async function loadProject(projectId: string): Promise<ProjectFile | null> {
  if (!isTauriAvailable()) {
    const projects = loadProjectsFallback();
    return projects.find((project) => project.id === projectId) ?? null;
  }

  try {
    const projectPath = await getProjectFilePath(projectId);
    const existsProject = await exists(projectPath, { baseDir: BaseDirectory.Document });
    if (!existsProject) {
      return null;
    }
    const contents = await readTextFile(projectPath, { baseDir: BaseDirectory.Document });
    return JSON.parse(contents) as ProjectFile;
  } catch {
    return null;
  }
}
