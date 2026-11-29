export type Profile = {
  avatarPath: string | null;
  createdAt: string;
  displayName: string | null;
  id: string;
  updatedAt: string;
};

export type Json =
  | boolean
  | number
  | string
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      projects: {
        Row: {
          created_at: number;
          deleted_at: number | null;
          id: string;
          name: string;
          payload: Json | null;
          synced_at: string;
          updated_at: number;
          user_id: string;
        };
        Insert: {
          created_at: number;
          deleted_at?: number | null;
          id: string;
          name: string;
          payload?: Json | null;
          synced_at?: string;
          updated_at: number;
          user_id: string;
        };
        Update: {
          created_at?: number;
          deleted_at?: number | null;
          name?: string;
          payload?: Json | null;
          synced_at?: string;
          updated_at?: number;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          avatar_path: string | null;
          created_at: string;
          display_name: string | null;
          id: string;
          updated_at: string;
        };
        Insert: {
          avatar_path?: string | null;
          created_at?: string;
          display_name?: string | null;
          id: string;
          updated_at?: string;
        };
        Update: {
          avatar_path?: string | null;
          display_name?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      apply_project_deletions: {
        Args: { deletions: Json };
        Returns: undefined;
      };
      apply_project_updates: {
        Args: { projects: Json };
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
