import type { Pack } from '@/validators/questionSchemas';

type ImportPackResponse = {
  ok: boolean;
  results: Array<{
    id: string;
    ok: boolean;
    errors?: Array<{ path: string; message: string }>;
  }>;
};

export type MediaAsset = {
  id: string;
  type: 'AUDIO' | 'VIDEO' | 'IMAGE';
  url: string;
  durationMs?: number;
  meta?: Record<string, unknown>;
};

export interface PackListItem {
  id: string;
  title?: string;
  locale?: string;
  categories?: string[];
  status: 'draft' | 'approved' | 'archived';
  questionsCountByType?: Record<string, number>;
}

export interface PackQuery {
  locale?: string;
  status?: string;
  type?: string;
  search?: string;
}

export async function importQuestionPacks(formData: FormData): Promise<ImportPackResponse> {
  const response = await fetch('/api/admin/questions/import', {
    method: 'POST',
    body: formData,
  });
  if (!response.ok) {
    throw new Error(`Import failed with status ${response.status}`);
  }
  return response.json();
}

export async function fetchMediaAssets(): Promise<MediaAsset[]> {
  const response = await fetch('/api/admin/media');
  if (!response.ok) {
    throw new Error(`Unable to load media assets (${response.status})`);
  }
  const data = await response.json();
  return data.assets || data;
}

export async function uploadMediaAsset(payload: FormData): Promise<MediaAsset> {
  const response = await fetch('/api/admin/media/upload', {
    method: 'POST',
    body: payload,
  });
  if (!response.ok) {
    throw new Error(`Upload failed with status ${response.status}`);
  }
  return response.json();
}

export async function savePack(pack: Pack): Promise<Pack> {
  const response = await fetch(`/api/admin/packs/${encodeURIComponent(pack.id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(pack),
  });
  if (!response.ok) {
    throw new Error(`Failed to save pack (${response.status})`);
  }
  return response.json();
}

export async function fetchPacks(query: PackQuery = {}): Promise<PackListItem[]> {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value) params.append(key, value);
  });
  const url = params.size ? `/api/questions?${params.toString()}` : '/api/questions';
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to load packs (${response.status})`);
  }
  return response.json();
}

export async function updatePackStatus(id: string, status: 'draft' | 'approved' | 'archived'): Promise<void> {
  const response = await fetch(`/api/admin/packs/${encodeURIComponent(id)}/status`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  if (!response.ok) {
    throw new Error(`Failed to update status (${response.status})`);
  }
}

export async function exportPack(id: string): Promise<Blob> {
  const response = await fetch(`/api/admin/packs/${encodeURIComponent(id)}/export`);
  if (!response.ok) {
    throw new Error(`Failed to export pack (${response.status})`);
  }
  return response.blob();
}


export async function fetchQuestionPackById(id: string): Promise<Pack> {
  const response = await fetch(`/api/admin/packs/${encodeURIComponent(id)}`);
  if (!response.ok) {
    throw new Error(`Failed to load pack (${response.status})`);
  }
  const pack = await response.json();
  // Return the pack data in the expected format
  return pack.rounds || pack;
}

// Media Assets API
export async function getMediaAsset(id: string): Promise<MediaAsset> {
  const response = await fetch(`/api/admin/media/${encodeURIComponent(id)}`);
  if (!response.ok) {
    throw new Error(`Failed to load media asset (${response.status})`);
  }
  const data = await response.json();
  return data.asset;
}

export async function createMediaAsset(asset: Omit<MediaAsset, 'id'>): Promise<MediaAsset> {
  const response = await fetch('/api/admin/media', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(asset),
  });
  if (!response.ok) {
    throw new Error(`Failed to create media asset (${response.status})`);
  }
  const data = await response.json();
  return data.asset;
}

export async function updateMediaAsset(id: string, updates: Partial<MediaAsset>): Promise<MediaAsset> {
  const response = await fetch(`/api/admin/media/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  if (!response.ok) {
    throw new Error(`Failed to update media asset (${response.status})`);
  }
  const data = await response.json();
  return data.asset;
}

export async function deleteMediaAsset(id: string): Promise<void> {
  const response = await fetch(`/api/admin/media/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    throw new Error(`Failed to delete media asset (${response.status})`);
  }
}

export async function bulkDeleteMediaAssets(assetIds: string[]): Promise<{ deletedCount: number }> {
  const response = await fetch('/api/admin/media/bulk-delete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ assetIds }),
  });
  if (!response.ok) {
    throw new Error(`Failed to bulk delete media assets (${response.status})`);
  }
  const data = await response.json();
  return { deletedCount: data.deletedCount };
}

export async function bulkUpdateMediaAssets(assetIds: string[], updates: any): Promise<{ updatedCount: number }> {
  const response = await fetch('/api/admin/media/bulk-update', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ assetIds, updates }),
  });
  if (!response.ok) {
    throw new Error(`Failed to bulk update media assets (${response.status})`);
  }
  const data = await response.json();
  return { updatedCount: data.updatedCount };
}

export async function getMediaAssetsStats(): Promise<any> {
  const response = await fetch('/api/admin/media/stats');
  if (!response.ok) {
    throw new Error(`Failed to load media assets stats (${response.status})`);
  }
  return response.json();
}

export async function duplicateMediaAsset(id: string): Promise<MediaAsset> {
  const response = await fetch(`/api/admin/media/${encodeURIComponent(id)}/duplicate`, {
    method: 'POST',
  });
  if (!response.ok) {
    throw new Error(`Failed to duplicate media asset (${response.status})`);
  }
  const data = await response.json();
  return data.asset;
}

// Media Question Binding API
export async function getQuestionsForMediaBinding(query?: {
  type?: 'MELODY' | 'SCENE';
  packId?: string;
  status?: 'bound' | 'unbound' | 'all';
  search?: string;
  page?: number;
  limit?: number;
}): Promise<{ questions: any[]; pagination: any }> {
  const params = new URLSearchParams();
  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined) {
        params.append(key, value.toString());
      }
    });
  }
  
  const response = await fetch(`/api/admin/questions/media-binding?${params.toString()}`);
  if (!response.ok) {
    throw new Error(`Failed to load questions for media binding (${response.status})`);
  }
  return response.json();
}

export async function bindMediaToQuestion(questionId: string, assetId: string, field?: 'clipId' | 'stillId'): Promise<any> {
  const response = await fetch(`/api/admin/questions/${encodeURIComponent(questionId)}/media`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ assetId, field }),
  });
  if (!response.ok) {
    throw new Error(`Failed to bind media to question (${response.status})`);
  }
  return response.json();
}

export async function unbindMediaFromQuestion(questionId: string, field?: 'clipId' | 'stillId'): Promise<any> {
  const response = await fetch(`/api/admin/questions/${encodeURIComponent(questionId)}/media`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ field }),
  });
  if (!response.ok) {
    throw new Error(`Failed to unbind media from question (${response.status})`);
  }
  return response.json();
}

export async function bulkBindMediaToQuestions(bindings: Array<{ questionId: string; assetId: string; field?: 'clipId' | 'stillId' }>): Promise<any> {
  const response = await fetch('/api/admin/questions/bulk-bind-media', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bindings }),
  });
  if (!response.ok) {
    throw new Error(`Failed to bulk bind media to questions (${response.status})`);
  }
  return response.json();
}

export async function getQuestionMedia(questionId: string): Promise<any> {
  const response = await fetch(`/api/admin/questions/${encodeURIComponent(questionId)}/media`);
  if (!response.ok) {
    throw new Error(`Failed to get question media (${response.status})`);
  }
  return response.json();
}

export async function getMediaBindingStats(): Promise<any> {
  const response = await fetch('/api/admin/questions/media-binding/stats');
  if (!response.ok) {
    throw new Error(`Failed to load media binding stats (${response.status})`);
  }
  return response.json();
}
