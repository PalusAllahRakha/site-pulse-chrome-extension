import type { SavedScenario, SimulationInput } from '@/types/workflows';

const KEY = 'seoScenarios';

export async function listScenarios(): Promise<SavedScenario[]> {
  const result = await chrome.storage.local.get(KEY);
  return (result[KEY] as SavedScenario[] | undefined) ?? [];
}

export async function saveScenario(scenario: SavedScenario): Promise<void> {
  const all = await listScenarios();
  await chrome.storage.local.set({ [KEY]: [scenario, ...all].slice(0, 50) });
}

export async function deleteScenario(id: string): Promise<void> {
  const all = await listScenarios();
  await chrome.storage.local.set({ [KEY]: all.filter((s) => s.id !== id) });
}

export function createScenario(opts: {
  name: string;
  url: string;
  input: SimulationInput;
  resultSummary: string;
  projectId?: string;
}): SavedScenario {
  return {
    id: `scen_${Date.now()}`,
    name: opts.name,
    url: opts.url,
    input: opts.input,
    resultSummary: opts.resultSummary,
    projectId: opts.projectId,
    createdAt: new Date().toISOString(),
  };
}
