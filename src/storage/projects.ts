import type { SeoProject } from '@/types';

const KEY = 'seoProjects';

export async function getProjects(): Promise<SeoProject[]> {
  const result = await chrome.storage.local.get(KEY);
  return (result[KEY] as SeoProject[] | undefined) ?? [];
}

export async function saveProject(project: SeoProject): Promise<void> {
  const projects = await getProjects();
  const idx = projects.findIndex((p) => p.id === project.id);
  if (idx >= 0) projects[idx] = project;
  else projects.unshift(project);
  await chrome.storage.local.set({ [KEY]: projects.slice(0, 50) });
}

export async function deleteProject(id: string): Promise<void> {
  const projects = await getProjects();
  await chrome.storage.local.set({ [KEY]: projects.filter((p) => p.id !== id) });
}

export function createProject(partial: Partial<SeoProject> & { name: string; domain: string }): SeoProject {
  const now = new Date().toISOString();
  return {
    id: `proj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: partial.name,
    domain: partial.domain,
    targetMarket: partial.targetMarket ?? '',
    targetLanguage: partial.targetLanguage ?? 'en',
    urls: partial.urls ?? [],
    keywords: partial.keywords ?? [],
    competitorUrls: partial.competitorUrls ?? [],
    notes: partial.notes ?? '',
    createdAt: now,
    updatedAt: now,
  };
}
