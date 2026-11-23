import { apiClient } from "./client";

export interface CollectionPropertyCatalogItem {
  key: string;
  display_name: string;
  description: string;
  icon?: string;
  is_required?: boolean;
  default_enabled?: boolean;
  category?: string;
}

export interface PropertiesCatalogResponse {
  properties: CollectionPropertyCatalogItem[];
}

export interface NameAvailabilityResponse {
  available: boolean;
  collection_name: string;
  sanitized_name?: string;
  reason?: string;
}

export interface CreateCollectionPayload {
  collection_name: string;
  display_name: string;
  collection_type: string;
  description?: string;
  avatar_url?: string;
  banner_url?: string;
  theme_color?: string;
  visibility?: "public" | "private" | "request_to_join";
  properties: string[];
  settings?: Record<string, any>;
}

export interface CollectionResponse {
  id: number;
  collection_name: string;
  display_name?: string;
  collection_type: string;
  description?: string;
  avatar_url?: string;
  banner_url?: string;
  theme_color?: string;
  visibility?: string;
  status?: string;
  properties?: string[];
  collection_tables?: string[];
  created_by?: number;
  settings?: Record<string, any>;
  created_at?: string;
  updated_at?: string;
}

export interface CreateCollectionResponse {
  success?: boolean;
  collection: CollectionResponse;
  membership?: {
    user_id: number;
    role: string;
    is_active: boolean;
  };
}

export interface CollectionInviteCreatePayload {
  role?: string;
  max_uses?: number | null;
  expires_in_hours?: number | null;
}

export interface CollectionInviteResponse {
  id?: number;
  invite_code: string;
  invite_url?: string;
  role: string;
  max_uses?: number | null;
  uses_count?: number;
  expires_at?: string | null;
  is_active?: boolean;
}

export interface JoinByInviteResponse {
  success: boolean;
  message?: string;
  collection: {
    id: number;
    collection_name: string;
    display_name?: string;
    theme_color?: string;
    avatar_url?: string;
  };
  role: string;
}

export interface JoinRequestItem {
  id: number;
  collection_id: number;
  user_id: number;
  status: "pending" | "approved" | "rejected";
  note?: string;
  created_at: string;
  user?: {
    id: number;
    username: string;
    email?: string;
    avatar_url?: string;
  };
}

export interface CollectionMemberItem {
  id: number;
  user_id: number;
  collection_id: number;
  role: string;
  is_active: boolean;
  email?: string;
  username?: string;
  full_name?: string;
  display_name?: string;
  avatar_url?: string;
  created_at?: string;
}

export const collectionsApi = {
  /**
   * Check if a collection name / slug is available
   */
  async checkNameAvailability(name: string): Promise<NameAvailabilityResponse> {
    try {
      const res = await apiClient.get<NameAvailabilityResponse>(
        "collections/check-availability",
        { params: { name } }
      );
      return res;
    } catch (err: any) {
      if (err?.status === 409 || err?.data?.available === false) {
        return {
          available: false,
          collection_name: name,
          reason: err?.data?.reason || err.message || "Name is already taken",
        };
      }
      throw err;
    }
  },

  /**
   * Fetch available properties catalog
   */
  async getPropertiesCatalog(): Promise<PropertiesCatalogResponse> {
    return apiClient.get<PropertiesCatalogResponse>("collections/properties-catalog");
  },

  /**
   * Create a new collection
   */
  async createCollection(payload: CreateCollectionPayload): Promise<CreateCollectionResponse> {
    return apiClient.post<CreateCollectionResponse>("collections/", payload);
  },

  /**
   * Upload collection avatar logo
   */
  async uploadAvatar(collectionId: number | string, file: File): Promise<{ message: string; url: string }> {
    const formData = new FormData();
    formData.append("file", file);
    return apiClient.post<{ message: string; url: string }>(
      `collections/${collectionId}/avatar`,
      formData
    );
  },

  /**
   * Upload collection banner image
   */
  async uploadBanner(collectionId: number | string, file: File): Promise<{ message: string; url: string }> {
    const formData = new FormData();
    formData.append("file", file);
    return apiClient.post<{ message: string; url: string }>(
      `collections/${collectionId}/banner`,
      formData
    );
  },

  /**
   * Create an invitation link / code
   */
  async createInvite(
    collectionId: number | string,
    payload: CollectionInviteCreatePayload
  ): Promise<CollectionInviteResponse> {
    return apiClient.post<CollectionInviteResponse>(
      `collections/${collectionId}/invites`,
      payload
    );
  },

  /**
   * List active invites for a collection
   */
  async getInvites(collectionId: number | string): Promise<CollectionInviteResponse[]> {
    return apiClient.get<CollectionInviteResponse[]>(`collections/${collectionId}/invites`);
  },

  /**
   * Delete / revoke an invite
   */
  async deleteInvite(collectionId: number | string, inviteId: number | string): Promise<void> {
    return apiClient.delete(`collections/${collectionId}/invites/${inviteId}`);
  },

  /**
   * Join a collection via invite code
   */
  async joinByInvite(inviteCode: string): Promise<JoinByInviteResponse> {
    const cleanCode = inviteCode.trim().replace(/^.*\/invite\//, "");
    return apiClient.post<JoinByInviteResponse>(
      `collections/join-by-invite/${encodeURIComponent(cleanCode)}`
    );
  },

  /**
   * Submit join request for private workspace
   */
  async submitJoinRequest(collectionId: number | string, note?: string): Promise<any> {
    return apiClient.post(`collections/${collectionId}/join-requests`, { note });
  },

  /**
   * List join requests for collection admins
   */
  async getJoinRequests(collectionId: number | string, status = "pending"): Promise<JoinRequestItem[]> {
    return apiClient.get<JoinRequestItem[]>(
      `collections/${collectionId}/join-requests`,
      { params: { status } }
    );
  },

  /**
   * Approve or reject a join request
   */
  async actionJoinRequest(
    collectionId: number | string,
    requestId: number | string,
    action: "approve" | "reject"
  ): Promise<any> {
    return apiClient.post(
      `collections/${collectionId}/join-requests/${requestId}/action`,
      { action }
    );
  },

  /**
   * Update collection details (uses PUT /collections/{id})
   */
  async updateCollection(
    collectionId: number | string,
    data: Partial<CreateCollectionPayload>
  ): Promise<CollectionResponse> {
    return apiClient.put<CollectionResponse>(`collections/${collectionId}`, data);
  },

  /**
   * Get collection members list
   */
  async getCollectionMembers(collectionId: number | string): Promise<CollectionMemberItem[]> {
    return apiClient.get<CollectionMemberItem[]>(`user-collections/collections/${collectionId}/users/`);
  },

  /**
   * Update a member's role in a collection
   */
  async updateMemberRole(
    collectionId: number | string,
    userId: number | string,
    role: string
  ): Promise<any> {
    return apiClient.put(`user-collections/collections/${collectionId}/users/${userId}/`, { role });
  },

  /**
   * Remove a member from a collection
   */
  async removeMember(
    collectionId: number | string,
    userId: number | string
  ): Promise<any> {
    return apiClient.delete(`user-collections/collections/${collectionId}/users/${userId}/`);
  },

  /**
   * Archive or hard delete a collection
   */
  async archiveCollection(
    collectionId: number | string,
    hardDelete = false
  ): Promise<{ success: boolean; message: string }> {
    return apiClient.delete<{ success: boolean; message: string }>(
      `collections/${collectionId}`,
      { params: { hard_delete: hardDelete } }
    );
  },
};
