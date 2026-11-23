import { create } from "zustand";
import { Collection } from "@/lib/types/collection";
import { apiClient } from "@/lib/api/client";
import { collectionsApi } from "@/lib/api/collections";

export interface CreateCollectionParams {
  collection_name: string;
  display_name?: string;
  collection_type?: string;
  description?: string;
  properties?: string[];
  theme_color?: string;
  visibility?: string;
  avatar_url?: string;
  banner_url?: string;
  avatarFile?: File;
  bannerFile?: File;
  settings?: Record<string, any>;
  userId?: number;
}

interface WorkspaceState {
  collections: Collection[];
  availableCollections: Collection[];
  activeCollection: Collection | null;
  pendingCollectionName: string | null;
  isLoading: boolean;
  sidebarCollapsed: boolean;
  isMobileNavOpen: boolean;

  loadCollections: () => Promise<void>;
  selectCollectionByName: (name: string) => void;
  selectCollectionById: (id: number) => void;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setMobileNavOpen: (open: boolean) => void;
  joinCollection: (collectionId: number, userId: number) => Promise<boolean>;
  joinByInvite: (inviteCode: string) => Promise<{ success: boolean; message?: string; collection?: Collection }>;
  createCollection: (params: CreateCollectionParams) => Promise<Collection | null>;
  updateCollectionInStore: (id: number, data: Partial<Collection>) => void;
  removeCollectionFromStore: (id: number) => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  collections: [],
  availableCollections: [],
  activeCollection: null,
  pendingCollectionName: null,
  isLoading: false,
  sidebarCollapsed: false,
  isMobileNavOpen: false,

  loadCollections: async () => {
    set({ isLoading: true });
    try {
      // 1. Fetch joined collections
      const myRes = await apiClient.get<unknown[]>("/user-collections/my-collections/");
      const parsedJoined: Collection[] = Array.isArray(myRes)
        ? myRes.map((item: any) => {
            const rawCol = item.collection || item;
            return {
              id: rawCol.id,
              collectionName: rawCol.collection_name,
              collectionType: rawCol.collection_type || "general",
              description: rawCol.description || "",
              status: rawCol.status || "active",
              properties: Array.isArray(rawCol.properties) ? rawCol.properties : ["Chat", "Profile"],
              collectionTables: rawCol.collection_tables || [],
              isMuted: item.is_muted ?? false,
              displayName: rawCol.display_name || rawCol.collection_name,
              avatarUrl: rawCol.avatar_url || rawCol.icon_url,
              bannerUrl: rawCol.banner_url || rawCol.cover_url,
              themeColor: rawCol.theme_color || "#4F46E5",
              visibility: rawCol.visibility || "public",
              role: item.role || rawCol.role || "user",
              createdBy: rawCol.created_by,
              settings: rawCol.settings,
              createdAt: rawCol.created_at,
              updatedAt: rawCol.updated_at,
            };
          })
        : [];

      // 2. Fetch all available collections
      const availRes = await apiClient.get<unknown[]>("/user-collections/available-collections/");
      const parsedAvail: Collection[] = Array.isArray(availRes)
        ? availRes.map((rawCol: any) => ({
            id: rawCol.id,
            collectionName: rawCol.collection_name,
            collectionType: rawCol.collection_type || "general",
            description: rawCol.description || "",
            status: rawCol.status || "active",
            properties: Array.isArray(rawCol.properties) ? rawCol.properties : ["Chat", "Profile"],
            collectionTables: rawCol.collection_tables || [],
            isMuted: rawCol.is_muted ?? false,
            displayName: rawCol.display_name || rawCol.collection_name,
            avatarUrl: rawCol.avatar_url || rawCol.icon_url,
            bannerUrl: rawCol.banner_url || rawCol.cover_url,
            themeColor: rawCol.theme_color || "#4F46E5",
            visibility: rawCol.visibility || "public",
            role: rawCol.role || "viewer",
            createdBy: rawCol.created_by,
            settings: rawCol.settings,
            createdAt: rawCol.created_at,
            updatedAt: rawCol.updated_at,
          }))
        : [];

      // Determine active collection in priority order:
      // 1. Explicit pending collection request (e.g., from the active route being mounted)
      // 2. URL slug parsed directly from window.location.pathname
      // 3. Stored collection from localStorage (nexo_last_active_collection)
      // 4. Current active collection if already set and still valid
      // 5. First joined collection, or first available collection
      let targetSlug = get().pendingCollectionName?.toLowerCase().trim() || null;

      if (!targetSlug && typeof window !== "undefined") {
        const path = window.location.pathname;
        const match = path.match(/^\/workspace\/([^\/]+)/);
        if (match && match[1] && match[1].toLowerCase() !== "workspace") {
          targetSlug = match[1].toLowerCase().trim();
        }
      }

      if (!targetSlug && typeof window !== "undefined") {
        try {
          const saved = localStorage.getItem("nexo_last_active_collection");
          if (saved) {
            targetSlug = saved.toLowerCase().trim();
          }
        } catch {
          // ignore localStorage access issues
        }
      }

      let nextActive: Collection | null = null;
      if (targetSlug) {
        nextActive =
          parsedJoined.find((c) => c.collectionName.toLowerCase().trim() === targetSlug) ||
          parsedAvail.find((c) => c.collectionName.toLowerCase().trim() === targetSlug) ||
          null;
      }

      if (!nextActive) {
        const currentActive = get().activeCollection;
        if (currentActive && parsedJoined.some((c) => c.id === currentActive.id)) {
          nextActive = currentActive;
        } else if (parsedJoined.length > 0) {
          nextActive = parsedJoined[0];
        } else if (parsedAvail.length > 0) {
          nextActive = parsedAvail[0];
        }
      }

      // Persist chosen active collection
      if (nextActive && typeof window !== "undefined") {
        try {
          localStorage.setItem(
            "nexo_last_active_collection",
            nextActive.collectionName.toLowerCase().trim()
          );
        } catch {
          // ignore
        }
      }

      set({
        collections: parsedJoined,
        availableCollections: parsedAvail,
        activeCollection: nextActive,
        pendingCollectionName: null,
        isLoading: false,
      });
    } catch (err: any) {
      if (err?.status !== 401 && err?.status !== 403) {
        console.error("Failed to load collections:", err);
      }
      set({ isLoading: false });
    }
  },

  selectCollectionByName: (name: string) => {
    if (!name) return;
    const normalized = name.toLowerCase().trim();

    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("nexo_last_active_collection", normalized);
      } catch {
        // ignore
      }
    }

    const { collections, availableCollections } = get();
    const found =
      collections.find((c) => c.collectionName.toLowerCase().trim() === normalized) ||
      availableCollections.find((c) => c.collectionName.toLowerCase().trim() === normalized);

    if (found) {
      set({ activeCollection: found, pendingCollectionName: null });
    } else {
      // Collections might not be loaded yet; store as pending so loadCollections picks it up
      set({ pendingCollectionName: normalized });
    }
  },

  selectCollectionById: (id: number) => {
    const { collections, availableCollections } = get();
    const found =
      collections.find((c) => c.id === id) ||
      availableCollections.find((c) => c.id === id);

    if (found) {
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(
            "nexo_last_active_collection",
            found.collectionName.toLowerCase().trim()
          );
        } catch {
          // ignore
        }
      }
      set({ activeCollection: found, pendingCollectionName: null });
    }
  },

  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setSidebarCollapsed: (collapsed: boolean) => set({ sidebarCollapsed: collapsed }),
  setMobileNavOpen: (open: boolean) => set({ isMobileNavOpen: open }),

  joinCollection: async (collectionId: number, userId: number) => {
    try {
      await apiClient.post(`/user-collections/collections/${collectionId}/users/`, {
        collection_id: String(collectionId),
        role: "viewer",
        permissions: { additionalProp1: {} },
        user_id: String(userId),
      });
      // Reload collections to update state
      await get().loadCollections();
      return true;
    } catch (err) {
      console.error("Failed to join collection:", err);
      return false;
    }
  },

  joinByInvite: async (inviteCode: string) => {
    try {
      const res = await collectionsApi.joinByInvite(inviteCode);
      await get().loadCollections();
      const matched = get().collections.find(
        (c) =>
          c.id === res?.collection?.id ||
          c.collectionName.toLowerCase() === res?.collection?.collection_name?.toLowerCase()
      );
      if (matched) {
        set({ activeCollection: matched });
      }
      return {
        success: true,
        message: res.message || "Successfully joined workspace",
        collection: matched,
      };
    } catch (err: any) {
      console.error("Failed to join by invite:", err);
      return {
        success: false,
        message: err.message || "Failed to join using invite code",
      };
    }
  },

  createCollection: async (params: CreateCollectionParams) => {
    try {
      const payload: Record<string, any> = {
        collection_name: params.collection_name,
        collection_type: params.collection_type || "general",
        description: params.description || "",
        status: "active",
        properties: params.properties || ["Chat", "Profile"],
      };

      if (params.display_name) payload.display_name = params.display_name;
      if (params.theme_color) payload.theme_color = params.theme_color;
      if (params.visibility) payload.visibility = params.visibility;
      if (params.avatar_url) payload.avatar_url = params.avatar_url;
      if (params.banner_url) payload.banner_url = params.banner_url;
      if (params.settings) payload.settings = params.settings;

      let createdCol: Collection | null = null;
      let newColId: number | null = null;
      let alreadyMember = false;

      try {
        const res = await apiClient.post<any>("/collections/", payload);
        const colData = res?.collection || res;
        alreadyMember = !!res?.membership;
        if (colData && (colData.id || colData.collection_name)) {
          const resolvedId = Number(colData.id) || Date.now();
          newColId = resolvedId;
          createdCol = {
            id: resolvedId,
            collectionName: colData.collection_name || params.collection_name,
            collectionType: colData.collection_type || params.collection_type || "general",
            description: colData.description || params.description || "",
            status: "active",
            properties: colData.properties || params.properties || ["Chat", "Profile"],
            collectionTables: colData.collection_tables || [],
            isMuted: false,
            displayName: colData.display_name || params.display_name || params.collection_name,
            avatarUrl: colData.avatar_url || params.avatar_url,
            bannerUrl: colData.banner_url || params.banner_url,
            themeColor: colData.theme_color || params.theme_color || "#4F46E5",
            visibility: colData.visibility || params.visibility || "public",
            role: "owner",
            createdBy: colData.created_by || params.userId,
            settings: colData.settings || params.settings,
            createdAt: colData.created_at || new Date().toISOString(),
            updatedAt: colData.updated_at || new Date().toISOString(),
          };
        }
      } catch (postErr: any) {
        console.error("Backend /collections/ direct call failed:", postErr);
        throw postErr;
      }

      if (createdCol && newColId && params.userId) {
        // Attempt to link current user to new collection only if not already assigned
        if (!alreadyMember) {
          try {
            await apiClient.post(`/user-collections/collections/${newColId}/users/`, {
              collection_id: String(newColId),
              role: "owner",
              permissions: { is_owner: true },
              user_id: String(params.userId),
            });
          } catch {
            // Ignore if backend auto-assigned or endpoint pending
          }
        }

        // Handle avatar upload if provided
        if (params.avatarFile) {
          try {
            const avatarRes = await collectionsApi.uploadAvatar(newColId, params.avatarFile);
            if (avatarRes?.url) {
              createdCol.avatarUrl = avatarRes.url;
            }
          } catch (uploadErr) {
            console.warn("Failed to upload collection avatar:", uploadErr);
          }
        }

        // Handle banner upload if provided
        if (params.bannerFile) {
          try {
            const bannerRes = await collectionsApi.uploadBanner(newColId, params.bannerFile);
            if (bannerRes?.url) {
              createdCol.bannerUrl = bannerRes.url;
            }
          } catch (uploadErr) {
            console.warn("Failed to upload collection banner:", uploadErr);
          }
        }
      }

      // Optimistically insert into local state so user sees it instantly
      if (createdCol) {
        const currentList = get().collections;
        const exists = currentList.some(
          (c) => c.collectionName.toLowerCase() === createdCol!.collectionName.toLowerCase()
        );
        if (!exists) {
          set({
            collections: [createdCol, ...currentList],
            activeCollection: createdCol,
          });
        }
      }

      // Trigger background sync
      get().loadCollections().catch(() => {});

      return createdCol;
    } catch (err: any) {
      console.error("Failed to create collection:", err);
      throw err;
    }
  },

  updateCollectionInStore: (id: number, data: Partial<Collection>) => {
    set((state) => {
      const updatedCollections = state.collections.map((col) =>
        col.id === id ? { ...col, ...data } : col
      );
      const updatedActive =
        state.activeCollection?.id === id
          ? { ...state.activeCollection, ...data }
          : state.activeCollection;
      return {
        collections: updatedCollections,
        activeCollection: updatedActive,
      };
    });
  },

  removeCollectionFromStore: (id: number) => {
    set((state) => {
      const updatedCollections = state.collections.filter((col) => col.id !== id);
      const updatedActive =
        state.activeCollection?.id === id
          ? updatedCollections[0] || null
          : state.activeCollection;
      return {
        collections: updatedCollections,
        activeCollection: updatedActive,
      };
    });
  },
}));
