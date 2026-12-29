const STORAGE_KEY = 'project-file-tree-expanded:v1';

let expandedProjects = new Set<string>();
const listeners = new Set<() => void>();

function emit(): void {
  for (const cb of [...listeners]) cb();
}

function loadFromStorage(): void {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) expandedProjects = new Set(JSON.parse(raw));
  } catch {
    // ignore
  }
}

function persist(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...expandedProjects]));
  } catch {
    // ignore
  }
}

loadFromStorage();

export function isProjectFileTreeExpanded(projectKey: string): boolean {
  return expandedProjects.has(projectKey);
}

export function setProjectFileTreeExpanded(projectKey: string, expanded: boolean): void {
  if (expanded) {
    expandedProjects.add(projectKey);
  } else {
    expandedProjects.delete(projectKey);
  }
  persist();
  emit();
}

export function toggleProjectFileTree(projectKey: string): void {
  setProjectFileTreeExpanded(projectKey, !expandedProjects.has(projectKey));
}

export function subscribeProjectFileTree(cb: () => void): () => void {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}

export function __resetProjectFileTreeStore(): void {
  expandedProjects.clear();
  listeners.clear();
  try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
}
