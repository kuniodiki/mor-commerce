export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      categories: {
        Row: {
          active: boolean
          created_at: string
          description: string | null
          id: string
          name: string
          slug: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          description?: string | null
          id?: string
          name: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      collections: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          published: boolean
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          published?: boolean
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          published?: boolean
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      inventory_balances: {
        Row: {
          available: number
          damaged: number
          in_transit: number
          last_movement_id: number | null
          location_id: string
          on_hand: number | null
          opened_at: string
          opened_by: string
          opening_operation_id: string
          reserved: number
          updated_at: string
          variant_id: string
        }
        Insert: {
          available?: number
          damaged?: number
          in_transit?: number
          last_movement_id?: number | null
          location_id: string
          on_hand?: number | null
          opened_at: string
          opened_by: string
          opening_operation_id: string
          reserved?: number
          updated_at?: string
          variant_id: string
        }
        Update: {
          available?: number
          damaged?: number
          in_transit?: number
          last_movement_id?: number | null
          location_id?: string
          on_hand?: number | null
          opened_at?: string
          opened_by?: string
          opening_operation_id?: string
          reserved?: number
          updated_at?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_balances_last_movement_id_fkey"
            columns: ["last_movement_id"]
            isOneToOne: false
            referencedRelation: "inventory_movements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_balances_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_balances_opened_by_fkey"
            columns: ["opened_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_balances_opening_operation_id_fkey"
            columns: ["opening_operation_id"]
            isOneToOne: true
            referencedRelation: "inventory_operations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_balances_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_movements: {
        Row: {
          bucket: Database["public"]["Enums"]["inventory_bucket"]
          created_at: string
          created_by: string
          delta: number
          id: number
          idempotency_key: string
          location_id: string
          movement_type: Database["public"]["Enums"]["inventory_movement_type"]
          operation_id: string
          reason: Database["public"]["Enums"]["inventory_reason"]
          variant_id: string
        }
        Insert: {
          bucket: Database["public"]["Enums"]["inventory_bucket"]
          created_at?: string
          created_by: string
          delta: number
          id?: never
          idempotency_key: string
          location_id: string
          movement_type: Database["public"]["Enums"]["inventory_movement_type"]
          operation_id: string
          reason: Database["public"]["Enums"]["inventory_reason"]
          variant_id: string
        }
        Update: {
          bucket?: Database["public"]["Enums"]["inventory_bucket"]
          created_at?: string
          created_by?: string
          delta?: number
          id?: never
          idempotency_key?: string
          location_id?: string
          movement_type?: Database["public"]["Enums"]["inventory_movement_type"]
          operation_id?: string
          reason?: Database["public"]["Enums"]["inventory_reason"]
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_movements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_operation_id_fkey"
            columns: ["operation_id"]
            isOneToOne: false
            referencedRelation: "inventory_operations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_operations: {
        Row: {
          created_at: string
          created_by: string
          id: string
          idempotency_key: string
          kind: Database["public"]["Enums"]["inventory_movement_type"]
          location_id: string
          note: string | null
          reason: Database["public"]["Enums"]["inventory_reason"]
          reference: string | null
          request_fingerprint: string
          result: Json
          variant_id: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          idempotency_key: string
          kind: Database["public"]["Enums"]["inventory_movement_type"]
          location_id: string
          note?: string | null
          reason: Database["public"]["Enums"]["inventory_reason"]
          reference?: string | null
          request_fingerprint: string
          result: Json
          variant_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          idempotency_key?: string
          kind?: Database["public"]["Enums"]["inventory_movement_type"]
          location_id?: string
          note?: string | null
          reason?: Database["public"]["Enums"]["inventory_reason"]
          reference?: string | null
          request_fingerprint?: string
          result?: Json
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_operations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_operations_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_operations_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      locations: {
        Row: {
          active: boolean
          code: string
          created_at: string
          id: string
          name: string
          type: Database["public"]["Enums"]["location_type"] | null
          updated_at: string
        }
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          id?: string
          name: string
          type?: Database["public"]["Enums"]["location_type"] | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          id?: string
          name?: string
          type?: Database["public"]["Enums"]["location_type"] | null
          updated_at?: string
        }
        Relationships: []
      }
      product_images: {
        Row: {
          alt: string
          created_at: string
          id: string
          is_primary: boolean
          product_id: string
          sort_order: number
          storage_path: string
          variant_id: string | null
        }
        Insert: {
          alt?: string
          created_at?: string
          id?: string
          is_primary?: boolean
          product_id: string
          sort_order?: number
          storage_path: string
          variant_id?: string | null
        }
        Update: {
          alt?: string
          created_at?: string
          id?: string
          is_primary?: boolean
          product_id?: string
          sort_order?: number
          storage_path?: string
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_images_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_images_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      product_variants: {
        Row: {
          active: boolean
          created_at: string
          finish: string | null
          id: string
          min_stock: number
          price_cents: number | null
          product_id: string
          size: string | null
          sku: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          finish?: string | null
          id?: string
          min_stock?: number
          price_cents?: number | null
          product_id: string
          size?: string | null
          sku: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          finish?: string | null
          id?: string
          min_stock?: number
          price_cents?: number | null
          product_id?: string
          size?: string | null
          sku?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          care_notes: string | null
          category_id: string
          code: string | null
          collection_id: string | null
          created_at: string
          description: string | null
          finish: string | null
          id: string
          material: string | null
          measurements: string | null
          name: string
          published: boolean
          published_at: string | null
          slug: string
          status: Database["public"]["Enums"]["product_status"]
          unit: Database["public"]["Enums"]["product_unit"]
          updated_at: string
        }
        Insert: {
          care_notes?: string | null
          category_id: string
          code?: string | null
          collection_id?: string | null
          created_at?: string
          description?: string | null
          finish?: string | null
          id?: string
          material?: string | null
          measurements?: string | null
          name: string
          published?: boolean
          published_at?: string | null
          slug: string
          status?: Database["public"]["Enums"]["product_status"]
          unit?: Database["public"]["Enums"]["product_unit"]
          updated_at?: string
        }
        Update: {
          care_notes?: string | null
          category_id?: string
          code?: string | null
          collection_id?: string | null
          created_at?: string
          description?: string | null
          finish?: string | null
          id?: string
          material?: string | null
          measurements?: string | null
          name?: string
          published?: boolean
          published_at?: string | null
          slug?: string
          status?: Database["public"]["Enums"]["product_status"]
          unit?: Database["public"]["Enums"]["product_unit"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "collections"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          active: boolean
          created_at: string
          display_name: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          display_name: string
          id: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          display_name?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Relationships: []
      }
      user_locations: {
        Row: {
          can_receive: boolean
          created_at: string
          location_id: string
          user_id: string
        }
        Insert: {
          can_receive?: boolean
          created_at?: string
          location_id: string
          user_id: string
        }
        Update: {
          can_receive?: boolean
          created_at?: string
          location_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_locations_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_locations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_inventory_reconciliation: {
        Args: { p_location_id?: string }
        Returns: {
          balance_qty: number
          bucket: Database["public"]["Enums"]["inventory_bucket"]
          difference: number
          issue: string
          ledger_qty: number
          location_id: string
          variant_id: string
        }[]
      }
      admin_list_users: {
        Args: never
        Returns: {
          active: boolean
          created_at: string
          display_name: string
          email: string
          email_confirmed_at: string
          id: string
          invited_at: string
          last_sign_in_at: string
          location_ids: string[]
          role: Database["public"]["Enums"]["app_role"]
        }[]
      }
      admin_list_variant_costs: {
        Args: never
        Returns: {
          cost_cents: number
          updated_at: string
          variant_id: string
        }[]
      }
      admin_provision_invited_user: {
        Args: {
          p_display_name: string
          p_location_ids: string[]
          p_role: Database["public"]["Enums"]["app_role"]
          p_user_id: string
        }
        Returns: undefined
      }
      admin_reorder_product_images: {
        Args: { p_image_ids: string[]; p_product_id: string }
        Returns: undefined
      }
      admin_set_primary_image: {
        Args: { p_image_id: string }
        Returns: undefined
      }
      admin_set_user_locations: {
        Args: { p_location_ids: string[]; p_user_id: string }
        Returns: undefined
      }
      admin_set_variant_cost: {
        Args: { p_cost_cents: number; p_variant_id: string }
        Returns: undefined
      }
      admin_update_profile: {
        Args: {
          p_active: boolean
          p_display_name: string
          p_role: Database["public"]["Enums"]["app_role"]
          p_user_id: string
        }
        Returns: undefined
      }
      admin_update_user_access: {
        Args: {
          p_active: boolean
          p_location_ids: string[]
          p_role: Database["public"]["Enums"]["app_role"]
          p_user_id: string
        }
        Returns: undefined
      }
      catalog_reorder_product_images: {
        Args: { p_image_ids: string[]; p_product_id: string }
        Returns: undefined
      }
      catalog_set_primary_image: {
        Args: { p_image_id: string }
        Returns: undefined
      }
      inventory_adjust: {
        Args: {
          p_bucket: Database["public"]["Enums"]["inventory_bucket"]
          p_delta: number
          p_idempotency_key: string
          p_location_id: string
          p_note?: string
          p_reason: Database["public"]["Enums"]["inventory_reason"]
          p_reference?: string
          p_variant_id: string
        }
        Returns: Json
      }
      inventory_history: {
        Args: { p_limit?: number; p_location_id: string; p_variant_id?: string }
        Returns: {
          actor_name: string
          available_delta: number
          created_at: string
          damaged_delta: number
          kind: Database["public"]["Enums"]["inventory_movement_type"]
          note: string
          operation_id: string
          product_name: string
          reason: Database["public"]["Enums"]["inventory_reason"]
          reference: string
          sku: string
          variant_id: string
        }[]
      }
      inventory_open: {
        Args: {
          p_available: number
          p_damaged: number
          p_idempotency_key: string
          p_location_id: string
          p_note?: string
          p_variant_id: string
        }
        Returns: Json
      }
      inventory_reclassify: {
        Args: {
          p_from_bucket: Database["public"]["Enums"]["inventory_bucket"]
          p_idempotency_key: string
          p_location_id: string
          p_note?: string
          p_quantity: number
          p_reason: Database["public"]["Enums"]["inventory_reason"]
          p_to_bucket: Database["public"]["Enums"]["inventory_bucket"]
          p_variant_id: string
        }
        Returns: Json
      }
    }
    Enums: {
      app_role: "admin" | "operation" | "seller"
      inventory_bucket: "available" | "reserved" | "in_transit" | "damaged"
      inventory_movement_type: "opening" | "adjustment" | "reclassification"
      inventory_reason:
        | "opening_count"
        | "found"
        | "missing"
        | "count_correction"
        | "damaged"
        | "recovered"
      location_type: "warehouse" | "custody" | "seller" | "store"
      product_status: "draft" | "active" | "archived"
      product_unit: "piece" | "pair" | "set"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "operation", "seller"],
      inventory_bucket: ["available", "reserved", "in_transit", "damaged"],
      inventory_movement_type: ["opening", "adjustment", "reclassification"],
      inventory_reason: [
        "opening_count",
        "found",
        "missing",
        "count_correction",
        "damaged",
        "recovered",
      ],
      location_type: ["warehouse", "custody", "seller", "store"],
      product_status: ["draft", "active", "archived"],
      product_unit: ["piece", "pair", "set"],
    },
  },
} as const
