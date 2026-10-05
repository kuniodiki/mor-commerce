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
      purchase_order_items: {
        Row: {
          created_at: string
          id: string
          purchase_order_id: string
          quantity_ordered: number
          quantity_received: number
          updated_at: string
          variant_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          purchase_order_id: string
          quantity_ordered: number
          quantity_received?: number
          updated_at?: string
          variant_id: string
        }
        Update: {
          created_at?: string
          id?: string
          purchase_order_id?: string
          quantity_ordered?: number
          quantity_received?: number
          updated_at?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_order_items_purchase_order_id_fkey"
            columns: ["purchase_order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_orders: {
        Row: {
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          close_reason: string | null
          closed_at: string | null
          closed_by: string | null
          created_at: string
          created_by: string
          currency: string
          destination_location_id: string
          external_reference: string | null
          folio: string
          id: string
          notes: string | null
          order_date: string
          ordered_at: string | null
          ordered_by: string | null
          status: Database["public"]["Enums"]["purchase_order_status"]
          supplier_id: string
          updated_at: string
        }
        Insert: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          close_reason?: string | null
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          created_by: string
          currency: string
          destination_location_id: string
          external_reference?: string | null
          folio: string
          id?: string
          notes?: string | null
          order_date: string
          ordered_at?: string | null
          ordered_by?: string | null
          status?: Database["public"]["Enums"]["purchase_order_status"]
          supplier_id: string
          updated_at?: string
        }
        Update: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          close_reason?: string | null
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          created_by?: string
          currency?: string
          destination_location_id?: string
          external_reference?: string | null
          folio?: string
          id?: string
          notes?: string | null
          order_date?: string
          ordered_at?: string | null
          ordered_by?: string | null
          status?: Database["public"]["Enums"]["purchase_order_status"]
          supplier_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_orders_cancelled_by_fkey"
            columns: ["cancelled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_closed_by_fkey"
            columns: ["closed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_destination_location_id_fkey"
            columns: ["destination_location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_ordered_by_fkey"
            columns: ["ordered_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_receipt_correction_items: {
        Row: {
          correction_id: string
          id: string
          inventory_operation_id: string
          purchase_receipt_item_id: string
          quantity_available: number
          quantity_damaged: number
          variant_id: string
        }
        Insert: {
          correction_id: string
          id?: string
          inventory_operation_id: string
          purchase_receipt_item_id: string
          quantity_available: number
          quantity_damaged: number
          variant_id: string
        }
        Update: {
          correction_id?: string
          id?: string
          inventory_operation_id?: string
          purchase_receipt_item_id?: string
          quantity_available?: number
          quantity_damaged?: number
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_receipt_correction_items_correction_id_fkey"
            columns: ["correction_id"]
            isOneToOne: false
            referencedRelation: "purchase_receipt_corrections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_receipt_correction_items_inventory_operation_id_fkey"
            columns: ["inventory_operation_id"]
            isOneToOne: true
            referencedRelation: "inventory_operations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_receipt_correction_items_purchase_receipt_item_id_fkey"
            columns: ["purchase_receipt_item_id"]
            isOneToOne: false
            referencedRelation: "purchase_receipt_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_receipt_correction_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_receipt_corrections: {
        Row: {
          created_at: string
          created_by: string
          folio: string
          id: string
          idempotency_key: string
          purchase_receipt_id: string
          reason: string
          request_fingerprint: string
          result: Json
        }
        Insert: {
          created_at?: string
          created_by: string
          folio: string
          id: string
          idempotency_key: string
          purchase_receipt_id: string
          reason: string
          request_fingerprint: string
          result: Json
        }
        Update: {
          created_at?: string
          created_by?: string
          folio?: string
          id?: string
          idempotency_key?: string
          purchase_receipt_id?: string
          reason?: string
          request_fingerprint?: string
          result?: Json
        }
        Relationships: [
          {
            foreignKeyName: "purchase_receipt_corrections_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_receipt_corrections_purchase_receipt_id_fkey"
            columns: ["purchase_receipt_id"]
            isOneToOne: false
            referencedRelation: "purchase_receipts"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_receipt_items: {
        Row: {
          id: string
          inventory_operation_id: string
          purchase_order_item_id: string
          purchase_receipt_id: string
          quantity_available: number
          quantity_damaged: number
          variant_id: string
        }
        Insert: {
          id?: string
          inventory_operation_id: string
          purchase_order_item_id: string
          purchase_receipt_id: string
          quantity_available: number
          quantity_damaged: number
          variant_id: string
        }
        Update: {
          id?: string
          inventory_operation_id?: string
          purchase_order_item_id?: string
          purchase_receipt_id?: string
          quantity_available?: number
          quantity_damaged?: number
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_receipt_items_inventory_operation_id_fkey"
            columns: ["inventory_operation_id"]
            isOneToOne: true
            referencedRelation: "inventory_operations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_receipt_items_purchase_order_item_id_fkey"
            columns: ["purchase_order_item_id"]
            isOneToOne: false
            referencedRelation: "purchase_order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_receipt_items_purchase_receipt_id_fkey"
            columns: ["purchase_receipt_id"]
            isOneToOne: false
            referencedRelation: "purchase_receipts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_receipt_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_receipts: {
        Row: {
          folio: string
          id: string
          idempotency_key: string
          location_id: string
          note: string | null
          purchase_order_id: string
          received_at: string
          received_by: string
          request_fingerprint: string
          result: Json
        }
        Insert: {
          folio: string
          id: string
          idempotency_key: string
          location_id: string
          note?: string | null
          purchase_order_id: string
          received_at?: string
          received_by: string
          request_fingerprint: string
          result: Json
        }
        Update: {
          folio?: string
          id?: string
          idempotency_key?: string
          location_id?: string
          note?: string | null
          purchase_order_id?: string
          received_at?: string
          received_by?: string
          request_fingerprint?: string
          result?: Json
        }
        Relationships: [
          {
            foreignKeyName: "purchase_receipts_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_receipts_purchase_order_id_fkey"
            columns: ["purchase_order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_receipts_received_by_fkey"
            columns: ["received_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          active: boolean
          contact: string | null
          created_at: string
          created_by: string
          id: string
          kind: Database["public"]["Enums"]["supplier_kind"] | null
          name: string
          notes: string | null
          updated_at: string
          url: string | null
        }
        Insert: {
          active?: boolean
          contact?: string | null
          created_at?: string
          created_by?: string
          id?: string
          kind?: Database["public"]["Enums"]["supplier_kind"] | null
          name: string
          notes?: string | null
          updated_at?: string
          url?: string | null
        }
        Update: {
          active?: boolean
          contact?: string | null
          created_at?: string
          created_by?: string
          id?: string
          kind?: Database["public"]["Enums"]["supplier_kind"] | null
          name?: string
          notes?: string | null
          updated_at?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "suppliers_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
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
      admin_purchase_order_add_item: {
        Args: {
          p_order_id: string
          p_quantity: number
          p_unit_cost_minor?: number
          p_variant_id: string
        }
        Returns: string
      }
      admin_purchase_order_cancel: {
        Args: { p_order_id: string; p_reason: string }
        Returns: Json
      }
      admin_purchase_order_close: {
        Args: { p_order_id: string; p_reason: string }
        Returns: Json
      }
      admin_purchase_order_confirm: {
        Args: { p_order_id: string }
        Returns: Json
      }
      admin_purchase_order_create: {
        Args: {
          p_currency: string
          p_destination_id: string
          p_external_reference?: string
          p_notes?: string
          p_order_date: string
          p_supplier_id: string
        }
        Returns: Json
      }
      admin_purchase_order_detail: {
        Args: { p_order_id: string }
        Returns: Json
      }
      admin_purchase_order_remove_item: {
        Args: { p_item_id: string }
        Returns: undefined
      }
      admin_purchase_order_update: {
        Args: {
          p_currency: string
          p_destination_id: string
          p_external_reference?: string
          p_notes?: string
          p_order_date: string
          p_order_id: string
          p_supplier_id: string
        }
        Returns: undefined
      }
      admin_purchase_order_update_item: {
        Args: {
          p_item_id: string
          p_quantity: number
          p_unit_cost_minor?: number
        }
        Returns: undefined
      }
      admin_purchase_orders: {
        Args: {
          p_search?: string
          p_status?: Database["public"]["Enums"]["purchase_order_status"]
          p_supplier_id?: string
        }
        Returns: {
          created_at: string
          currency: string
          destination_name: string
          external_reference: string
          folio: string
          id: string
          line_count: number
          lines_without_cost: number
          order_date: string
          status: Database["public"]["Enums"]["purchase_order_status"]
          subtotal_minor: number
          supplier_id: string
          supplier_kind: Database["public"]["Enums"]["supplier_kind"]
          supplier_name: string
          units_ordered: number
          units_received: number
        }[]
      }
      admin_purchase_reconciliation: {
        Args: never
        Returns: {
          actual: number
          expected: number
          folio: string
          issue: string
          purchase_order_id: string
          reference_id: string
        }[]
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
      purchase_receipt_correct: {
        Args: {
          p_idempotency_key: string
          p_lines: Json
          p_reason: string
          p_receipt_id: string
        }
        Returns: Json
      }
      purchase_receive: {
        Args: {
          p_idempotency_key: string
          p_lines: Json
          p_note?: string
          p_order_id: string
        }
        Returns: Json
      }
      receipt_history: {
        Args: { p_limit?: number; p_location_id: string; p_order_id?: string }
        Returns: {
          corrected_available: number
          corrected_damaged: number
          external_reference: string
          location_name: string
          note: string
          order_folio: string
          order_id: string
          product_name: string
          quantity_available: number
          quantity_damaged: number
          receipt_folio: string
          receipt_id: string
          received_at: string
          received_by_name: string
          sku: string
          supplier_name: string
        }[]
      }
      receiving_order_lines: {
        Args: { p_order_id: string }
        Returns: {
          counted: boolean
          external_reference: string
          finish: string
          image_path: string
          item_id: string
          location_id: string
          location_name: string
          order_folio: string
          order_id: string
          order_status: Database["public"]["Enums"]["purchase_order_status"]
          product_name: string
          quantity_ordered: number
          quantity_pending: number
          quantity_received: number
          size: string
          sku: string
          supplier_name: string
          unit: Database["public"]["Enums"]["product_unit"]
          variant_id: string
        }[]
      }
      receiving_orders: {
        Args: { p_location_id: string }
        Returns: {
          external_reference: string
          folio: string
          id: string
          line_count: number
          order_date: string
          ordered_at: string
          status: Database["public"]["Enums"]["purchase_order_status"]
          supplier_kind: Database["public"]["Enums"]["supplier_kind"]
          supplier_name: string
          units_ordered: number
          units_pending: number
          units_received: number
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "operation" | "seller"
      inventory_bucket: "available" | "reserved" | "in_transit" | "damaged"
      inventory_movement_type:
        | "opening"
        | "adjustment"
        | "reclassification"
        | "purchase_receipt"
        | "purchase_receipt_correction"
      inventory_reason:
        | "opening_count"
        | "found"
        | "missing"
        | "count_correction"
        | "damaged"
        | "recovered"
        | "purchase_receipt"
        | "receipt_correction"
      location_type: "warehouse" | "custody" | "seller" | "store"
      product_status: "draft" | "active" | "archived"
      product_unit: "piece" | "pair" | "set"
      purchase_order_status:
        | "draft"
        | "ordered"
        | "partially_received"
        | "received"
        | "closed"
        | "cancelled"
      supplier_kind:
        | "aliexpress"
        | "direct"
        | "marketplace"
        | "domestic"
        | "other"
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
      inventory_movement_type: [
        "opening",
        "adjustment",
        "reclassification",
        "purchase_receipt",
        "purchase_receipt_correction",
      ],
      inventory_reason: [
        "opening_count",
        "found",
        "missing",
        "count_correction",
        "damaged",
        "recovered",
        "purchase_receipt",
        "receipt_correction",
      ],
      location_type: ["warehouse", "custody", "seller", "store"],
      product_status: ["draft", "active", "archived"],
      product_unit: ["piece", "pair", "set"],
      purchase_order_status: [
        "draft",
        "ordered",
        "partially_received",
        "received",
        "closed",
        "cancelled",
      ],
      supplier_kind: [
        "aliexpress",
        "direct",
        "marketplace",
        "domestic",
        "other",
      ],
    },
  },
} as const
