import type { Entitlements, PlanId } from '@/types';
import { isPremiumUnlocked } from './accessCode';

const FREE_ENTITLEMENTS: Entitlements = {
  plan: 'free',
  features: {
    basicAnalysis: true,
    advancedIndexability: false,
    keywordIntelligence: true,
    contentOptimization: false,
    competitorComparison: false,
    bulkAnalysis: false,
    premiumReports: false,
    cloudHistory: false,
    projectManagement: true,
    aiAdvisor: false,
    gscIntegration: false,
    powerWorkspace: false,
    visualDebug: false,
  },
  limits: {
    historyItems: 25,
    bulkUrls: 0,
    competitorPages: 0,
    projects: 3,
    aiRequestsPerDay: 0,
  },
  billingStatus: 'none',
};

const PRO_ENTITLEMENTS: Entitlements = {
  plan: 'pro',
  features: {
    basicAnalysis: true,
    advancedIndexability: true,
    keywordIntelligence: true,
    contentOptimization: true,
    competitorComparison: true,
    bulkAnalysis: true,
    premiumReports: true,
    cloudHistory: false,
    projectManagement: true,
    aiAdvisor: true,
    gscIntegration: true,
    powerWorkspace: true,
    visualDebug: true,
  },
  limits: {
    historyItems: 200,
    bulkUrls: 50,
    competitorPages: 3,
    projects: 20,
    aiRequestsPerDay: 50,
  },
  billingStatus: 'active',
};

const AGENCY_ENTITLEMENTS: Entitlements = {
  plan: 'agency',
  features: {
    basicAnalysis: true,
    advancedIndexability: true,
    keywordIntelligence: true,
    contentOptimization: true,
    competitorComparison: true,
    bulkAnalysis: true,
    premiumReports: true,
    cloudHistory: true,
    projectManagement: true,
    aiAdvisor: true,
    gscIntegration: true,
    powerWorkspace: true,
    visualDebug: true,
  },
  limits: {
    historyItems: 1000,
    bulkUrls: 500,
    competitorPages: 3,
    projects: 100,
    aiRequestsPerDay: 500,
  },
  billingStatus: 'active',
};

/**
 * Free by default. OTP unlock grants Pro (Full Report + Workspace + Visual Debug).
 */
export async function getEntitlements(): Promise<Entitlements> {
  if (await isPremiumUnlocked()) {
    return { ...PRO_ENTITLEMENTS, billingStatus: 'active' };
  }
  return { ...FREE_ENTITLEMENTS };
}

export async function setDevPlan(plan: PlanId): Promise<void> {
  const isDev = !('update_url' in chrome.runtime.getManifest());
  if (!isDev) {
    throw new Error('Development plan override is disabled in production builds.');
  }
  if (plan === 'free') {
    await chrome.storage.local.set({ devPlan: 'free' });
    await chrome.storage.local.remove(['premiumAccessUnlockedV3', 'premiumUnlockedAt']);
    return;
  }
  await chrome.storage.local.set({
    devPlan: plan,
    premiumAccessUnlockedV3: true,
    premiumUnlockedAt: Date.now(),
  });
}

export function hasFeature(
  entitlements: Entitlements,
  feature: keyof Entitlements['features'],
): boolean {
  return Boolean(entitlements.features[feature]);
}

export { FREE_ENTITLEMENTS, PRO_ENTITLEMENTS, AGENCY_ENTITLEMENTS };
