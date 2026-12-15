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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          detail: NonNullable<Json>
          entity_id: string | null
          entity_type: string
          id: number
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          entity_id?: string | null
          entity_type: string
          id?: never
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          entity_id?: string | null
          entity_type?: string
          id?: never
        }
        Relationships: []
      }
      cash_remittances: {
        Row: {
          amount_kes: number
          created_at: string
          id: string
          recorded_by: string
          reference: string
          rider_id: string
        }
        ComputedFields: never
        Insert: {
          amount_kes: number
          created_at?: string
          id?: string
          recorded_by: string
          reference: string
          rider_id: string
        }
        Update: {
          amount_kes?: number
          created_at?: string
          id?: string
          recorded_by?: string
          reference?: string
          rider_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_remittances_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "riders"
            referencedColumns: ["user_id"]
          },
        ]
      }
      customer_addresses: {
        Row: {
          address_text: string
          created_at: string
          id: string
          instructions: string | null
          is_default: boolean
          label: string
          lat: number | null
          lng: number | null
          user_id: string
          zone_id: string | null
        }
        ComputedFields: never
        Insert: {
          address_text: string
          created_at?: string
          id?: string
          instructions?: string | null
          is_default?: boolean
          label: string
          lat?: number | null
          lng?: number | null
          user_id: string
          zone_id?: string | null
        }
        Update: {
          address_text?: string
          created_at?: string
          id?: string
          instructions?: string | null
          is_default?: boolean
          label?: string
          lat?: number | null
          lng?: number | null
          user_id?: string
          zone_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_addresses_zone_id_fkey"
            columns: ["zone_id"]
            isOneToOne: false
            referencedRelation: "delivery_zones"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_assignments: {
        Row: {
          delivered_at: string | null
          expires_at: string
          id: string
          offered_at: string
          order_id: string | null
          otp_attempts: number
          picked_up_at: string | null
          request_id: string | null
          responded_at: string | null
          rider_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          delivered_at?: string | null
          expires_at: string
          id?: string
          offered_at?: string
          order_id?: string | null
          otp_attempts?: number
          picked_up_at?: string | null
          request_id?: string | null
          responded_at?: string | null
          rider_id: string
          status?: string
        }
        Update: {
          delivered_at?: string | null
          expires_at?: string
          id?: string
          offered_at?: string
          order_id?: string | null
          otp_attempts?: number
          picked_up_at?: string | null
          request_id?: string | null
          responded_at?: string | null
          rider_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "delivery_assignments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_assignments_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "delivery_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_assignments_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "riders"
            referencedColumns: ["user_id"]
          },
        ]
      }
      delivery_request_history: {
        Row: {
          actor_id: string | null
          created_at: string
          from_status: string | null
          id: number
          note: string | null
          request_id: string
          to_status: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          from_status?: string | null
          id?: never
          note?: string | null
          request_id: string
          to_status: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          from_status?: string | null
          id?: never
          note?: string | null
          request_id?: string
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "delivery_request_history_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "delivery_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_requests: {
        Row: {
          contact_phone: string
          created_at: string
          customer_id: string
          delivered_at: string | null
          description: string | null
          distance_km: number
          drop_address: string
          drop_lat: number
          drop_lng: number
          fee_kes: number
          id: string
          kind: string
          parcel_category: string | null
          pickup_address: string
          pickup_lat: number
          pickup_lng: number
          recipient_name: string
          recipient_phone: string
          rider_id: string | null
          rider_payable_kes: number
          rider_payout_id: string | null
          status: string
          status_reason: string | null
          tracking_ref: string
          updated_at: string
          weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          contact_phone: string
          created_at?: string
          customer_id: string
          delivered_at?: string | null
          description?: string | null
          distance_km: number
          drop_address: string
          drop_lat: number
          drop_lng: number
          fee_kes: number
          id?: string
          kind: string
          parcel_category?: string | null
          pickup_address: string
          pickup_lat: number
          pickup_lng: number
          recipient_name: string
          recipient_phone: string
          rider_id?: string | null
          rider_payable_kes?: number
          rider_payout_id?: string | null
          status?: string
          status_reason?: string | null
          tracking_ref: string
          updated_at?: string
          weight_kg?: number | null
        }
        Update: {
          contact_phone?: string
          created_at?: string
          customer_id?: string
          delivered_at?: string | null
          description?: string | null
          distance_km?: number
          drop_address?: string
          drop_lat?: number
          drop_lng?: number
          fee_kes?: number
          id?: string
          kind?: string
          parcel_category?: string | null
          pickup_address?: string
          pickup_lat?: number
          pickup_lng?: number
          recipient_name?: string
          recipient_phone?: string
          rider_id?: string | null
          rider_payable_kes?: number
          rider_payout_id?: string | null
          status?: string
          status_reason?: string | null
          tracking_ref?: string
          updated_at?: string
          weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "delivery_requests_payout_fk"
            columns: ["rider_payout_id"]
            isOneToOne: false
            referencedRelation: "rider_payouts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_requests_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "riders"
            referencedColumns: ["user_id"]
          },
        ]
      }
      delivery_zones: {
        Row: {
          base_delivery_fee_kes: number
          center_lat: number
          center_lng: number
          created_at: string
          id: string
          is_active: boolean
          name: string
          radius_m: number
          rider_share_bps: number
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_delivery_fee_kes?: number
          center_lat: number
          center_lng: number
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          radius_m: number
          rider_share_bps?: number
          slug: string
          updated_at?: string
        }
        Update: {
          base_delivery_fee_kes?: number
          center_lat?: number
          center_lng?: number
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          radius_m?: number
          rider_share_bps?: number
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      discount_codes: {
        Row: {
          code: string
          created_at: string
          expires_at: string | null
          fixed_kes: number | null
          id: string
          is_active: boolean
          max_uses: number | null
          min_order_kes: number
          percent_bps: number | null
          used_count: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          expires_at?: string | null
          fixed_kes?: number | null
          id?: string
          is_active?: boolean
          max_uses?: number | null
          min_order_kes?: number
          percent_bps?: number | null
          used_count?: number
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string | null
          fixed_kes?: number | null
          id?: string
          is_active?: boolean
          max_uses?: number | null
          min_order_kes?: number
          percent_bps?: number | null
          used_count?: number
        }
        Relationships: []
      }
      disputes: {
        Row: {
          created_at: string
          id: string
          opened_by: string
          order_id: string
          reason: string
          resolution: string | null
          resolved_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          opened_by: string
          order_id: string
          reason: string
          resolution?: string | null
          resolved_by?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          opened_by?: string
          order_id?: string
          reason?: string
          resolution?: string | null
          resolved_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "disputes_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      fraud_flags: {
        Row: {
          created_at: string
          detail: NonNullable<Json>
          id: string
          investigation_note: string | null
          kind: string
          reviewed_by: string | null
          status: string
          subject_id: string
          subject_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          investigation_note?: string | null
          kind: string
          reviewed_by?: string | null
          status?: string
          subject_id: string
          subject_type: string
        }
        Update: {
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          investigation_note?: string | null
          kind?: string
          reviewed_by?: string | null
          status?: string
          subject_id?: string
          subject_type?: string
        }
        Relationships: []
      }
      ledger_entries: {
        Row: {
          account: string
          amount_kes: number
          created_at: string
          id: number
          order_id: string
        }
        ComputedFields: never
        Insert: {
          account: string
          amount_kes: number
          created_at?: string
          id?: never
          order_id: string
        }
        Update: {
          account?: string
          amount_kes?: number
          created_at?: string
          id?: never
          order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ledger_entries_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      merchant_categories: {
        Row: {
          created_at: string
          default_commission_bps: number
          id: string
          is_active: boolean
          kind: Database["public"]["Enums"]["merchant_kind"]
          name: string
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_commission_bps?: number
          id?: string
          is_active?: boolean
          kind: Database["public"]["Enums"]["merchant_kind"]
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          default_commission_bps?: number
          id?: string
          is_active?: boolean
          kind?: Database["public"]["Enums"]["merchant_kind"]
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      merchant_documents: {
        Row: {
          created_at: string
          doc_type: string
          id: string
          merchant_id: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          doc_type: string
          id?: string
          merchant_id: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          storage_path: string
        }
        Update: {
          created_at?: string
          doc_type?: string
          id?: string
          merchant_id?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "merchant_documents_merchant_id_fkey"
            columns: ["merchant_id"]
            isOneToOne: false
            referencedRelation: "merchants"
            referencedColumns: ["id"]
          },
        ]
      }
      merchant_private: {
        Row: {
          business_reg_no: string | null
          email: string | null
          merchant_id: string
          owner_name: string
          phone: string
          settlement_account: string | null
          settlement_method: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_reg_no?: string | null
          email?: string | null
          merchant_id: string
          owner_name: string
          phone: string
          settlement_account?: string | null
          settlement_method?: string | null
          updated_at?: string
        }
        Update: {
          business_reg_no?: string | null
          email?: string | null
          merchant_id?: string
          owner_name?: string
          phone?: string
          settlement_account?: string | null
          settlement_method?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "merchant_private_merchant_id_fkey"
            columns: ["merchant_id"]
            isOneToOne: true
            referencedRelation: "merchants"
            referencedColumns: ["id"]
          },
        ]
      }
      merchant_settlements: {
        Row: {
          commission_kes: number
          created_at: string
          gross_kes: number
          id: string
          merchant_id: string
          net_kes: number
          order_count: number
          paid_at: string | null
          reference: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          commission_kes: number
          created_at?: string
          gross_kes: number
          id?: string
          merchant_id: string
          net_kes: number
          order_count: number
          paid_at?: string | null
          reference?: string | null
          status?: string
        }
        Update: {
          commission_kes?: number
          created_at?: string
          gross_kes?: number
          id?: string
          merchant_id?: string
          net_kes?: number
          order_count?: number
          paid_at?: string | null
          reference?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "merchant_settlements_merchant_id_fkey"
            columns: ["merchant_id"]
            isOneToOne: false
            referencedRelation: "merchants"
            referencedColumns: ["id"]
          },
        ]
      }
      merchant_staff: {
        Row: {
          created_at: string
          merchant_id: string
          staff_role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          merchant_id: string
          staff_role?: string
          user_id: string
        }
        Update: {
          created_at?: string
          merchant_id?: string
          staff_role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "merchant_staff_merchant_id_fkey"
            columns: ["merchant_id"]
            isOneToOne: false
            referencedRelation: "merchants"
            referencedColumns: ["id"]
          },
        ]
      }
      merchant_zones: {
        Row: {
          merchant_id: string
          zone_id: string
        }
        ComputedFields: never
        Insert: {
          merchant_id: string
          zone_id: string
        }
        Update: {
          merchant_id?: string
          zone_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "merchant_zones_merchant_id_fkey"
            columns: ["merchant_id"]
            isOneToOne: false
            referencedRelation: "merchants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "merchant_zones_zone_id_fkey"
            columns: ["zone_id"]
            isOneToOne: false
            referencedRelation: "delivery_zones"
            referencedColumns: ["id"]
          },
        ]
      }
      merchants: {
        Row: {
          address_text: string
          approved_at: string | null
          approved_by: string | null
          category_id: string
          commission_bps_override: number | null
          cover_url: string | null
          created_at: string
          description: string | null
          id: string
          is_open: boolean
          lat: number
          lng: number
          logo_url: string | null
          name: string
          owner_id: string
          promo_commission_bps: number | null
          promo_ends_at: string | null
          rejection_reason: string | null
          slug: string
          sponsored_until: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address_text: string
          approved_at?: string | null
          approved_by?: string | null
          category_id: string
          commission_bps_override?: number | null
          cover_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_open?: boolean
          lat: number
          lng: number
          logo_url?: string | null
          name: string
          owner_id: string
          promo_commission_bps?: number | null
          promo_ends_at?: string | null
          rejection_reason?: string | null
          slug: string
          sponsored_until?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          address_text?: string
          approved_at?: string | null
          approved_by?: string | null
          category_id?: string
          commission_bps_override?: number | null
          cover_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_open?: boolean
          lat?: number
          lng?: number
          logo_url?: string | null
          name?: string
          owner_id?: string
          promo_commission_bps?: number | null
          promo_ends_at?: string | null
          rejection_reason?: string | null
          slug?: string
          sponsored_until?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "merchants_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "merchant_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          emailed_at: string | null
          id: string
          link: string | null
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          emailed_at?: string | null
          id?: string
          link?: string | null
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          emailed_at?: string | null
          id?: string
          link?: string | null
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      order_items: {
        Row: {
          id: string
          line_total_kes: number | null
          name: string
          order_id: string
          product_id: string | null
          qty: number
          unit_price_kes: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          line_total_kes?: never
          name: string
          order_id: string
          product_id?: string | null
          qty: number
          unit_price_kes: number
        }
        Update: {
          id?: string
          line_total_kes?: never
          name?: string
          order_id?: string
          product_id?: string | null
          qty?: number
          unit_price_kes?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      order_secrets: {
        Row: {
          delivery_otp: string
          order_id: string
        }
        ComputedFields: never
        Insert: {
          delivery_otp: string
          order_id: string
        }
        Update: {
          delivery_otp?: string
          order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_secrets_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_status_history: {
        Row: {
          actor_id: string | null
          created_at: string
          from_status: string | null
          id: number
          note: string | null
          order_id: string
          to_status: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          from_status?: string | null
          id?: never
          note?: string | null
          order_id: string
          to_status: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          from_status?: string | null
          id?: never
          note?: string | null
          order_id?: string
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_status_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          commission_bps: number
          commission_kes: number
          created_at: string
          customer_id: string
          customer_phone: string
          delivered_at: string | null
          delivery_address: string
          delivery_fee_kes: number
          delivery_lat: number | null
          delivery_lng: number | null
          discount_kes: number
          id: string
          merchant_id: string
          merchant_payable_kes: number | null
          notes: string | null
          order_no: string
          payment_method: string
          payment_status: string
          platform_earnings_kes: number | null
          rider_id: string | null
          rider_payable_kes: number
          rider_payout_id: string | null
          scheduled_for: string | null
          settlement_id: string | null
          status: string
          status_reason: string | null
          subtotal_kes: number
          total_kes: number | null
          updated_at: string
          zone_id: string
        }
        ComputedFields: never
        Insert: {
          commission_bps: number
          commission_kes: number
          created_at?: string
          customer_id: string
          customer_phone: string
          delivered_at?: string | null
          delivery_address: string
          delivery_fee_kes: number
          delivery_lat?: number | null
          delivery_lng?: number | null
          discount_kes?: number
          id?: string
          merchant_id: string
          merchant_payable_kes?: never
          notes?: string | null
          order_no: string
          payment_method?: string
          payment_status?: string
          platform_earnings_kes?: never
          rider_id?: string | null
          rider_payable_kes?: number
          rider_payout_id?: string | null
          scheduled_for?: string | null
          settlement_id?: string | null
          status?: string
          status_reason?: string | null
          subtotal_kes: number
          total_kes?: never
          updated_at?: string
          zone_id: string
        }
        Update: {
          commission_bps?: number
          commission_kes?: number
          created_at?: string
          customer_id?: string
          customer_phone?: string
          delivered_at?: string | null
          delivery_address?: string
          delivery_fee_kes?: number
          delivery_lat?: number | null
          delivery_lng?: number | null
          discount_kes?: number
          id?: string
          merchant_id?: string
          merchant_payable_kes?: never
          notes?: string | null
          order_no?: string
          payment_method?: string
          payment_status?: string
          platform_earnings_kes?: never
          rider_id?: string | null
          rider_payable_kes?: number
          rider_payout_id?: string | null
          scheduled_for?: string | null
          settlement_id?: string | null
          status?: string
          status_reason?: string | null
          subtotal_kes?: number
          total_kes?: never
          updated_at?: string
          zone_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_merchant_id_fkey"
            columns: ["merchant_id"]
            isOneToOne: false
            referencedRelation: "merchants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "riders"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "orders_zone_id_fkey"
            columns: ["zone_id"]
            isOneToOne: false
            referencedRelation: "delivery_zones"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount_kes: number
          checkout_request_id: string | null
          created_at: string
          id: string
          merchant_request_id: string | null
          order_id: string
          phone: string | null
          provider: string
          receipt_no: string | null
          result_desc: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_kes: number
          checkout_request_id?: string | null
          created_at?: string
          id?: string
          merchant_request_id?: string | null
          order_id: string
          phone?: string | null
          provider: string
          receipt_no?: string | null
          result_desc?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount_kes?: number
          checkout_request_id?: string | null
          created_at?: string
          id?: string
          merchant_request_id?: string | null
          order_id?: string
          phone?: string | null
          provider?: string
          receipt_no?: string | null
          result_desc?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      pricing_rules: {
        Row: {
          base_fee_kes: number
          id: string
          is_active: boolean
          min_fee_kes: number
          per_km_kes: number
          rider_share_bps: number
          service: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_fee_kes: number
          id?: string
          is_active?: boolean
          min_fee_kes: number
          per_km_kes: number
          rider_share_bps: number
          service: string
          updated_at?: string
        }
        Update: {
          base_fee_kes?: number
          id?: string
          is_active?: boolean
          min_fee_kes?: number
          per_km_kes?: number
          rider_share_bps?: number
          service?: string
          updated_at?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          category_label: string | null
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          is_available: boolean
          merchant_id: string
          name: string
          price_kes: number
          stock_qty: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_label?: string | null
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_available?: boolean
          merchant_id: string
          name: string
          price_kes: number
          stock_qty?: number | null
          updated_at?: string
        }
        Update: {
          category_label?: string | null
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_available?: boolean
          merchant_id?: string
          name?: string
          price_kes?: number
          stock_qty?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_merchant_id_fkey"
            columns: ["merchant_id"]
            isOneToOne: false
            referencedRelation: "merchants"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string | null
          id: string
          phone: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          phone?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          phone?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
      refunds: {
        Row: {
          admin_note: string | null
          amount_kes: number
          created_at: string
          id: string
          order_id: string
          reason: string
          reference: string | null
          requested_by: string
          reviewed_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          amount_kes: number
          created_at?: string
          id?: string
          order_id: string
          reason: string
          reference?: string | null
          requested_by: string
          reviewed_by?: string | null
          status?: string
        }
        Update: {
          admin_note?: string | null
          amount_kes?: number
          created_at?: string
          id?: string
          order_id?: string
          reason?: string
          reference?: string | null
          requested_by?: string
          reviewed_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "refunds_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      request_secrets: {
        Row: {
          delivery_otp: string
          request_id: string
        }
        ComputedFields: never
        Insert: {
          delivery_otp: string
          request_id: string
        }
        Update: {
          delivery_otp?: string
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "request_secrets_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "delivery_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          comment: string | null
          created_at: string
          customer_id: string
          id: string
          merchant_id: string
          order_id: string
          rating: number
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          customer_id: string
          id?: string
          merchant_id: string
          order_id: string
          rating: number
        }
        Update: {
          comment?: string | null
          created_at?: string
          customer_id?: string
          id?: string
          merchant_id?: string
          order_id?: string
          rating?: number
        }
        Relationships: [
          {
            foreignKeyName: "reviews_merchant_id_fkey"
            columns: ["merchant_id"]
            isOneToOne: false
            referencedRelation: "merchants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      rider_documents: {
        Row: {
          created_at: string
          doc_type: string
          id: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          rider_id: string
          status: string
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          doc_type: string
          id?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          rider_id: string
          status?: string
          storage_path: string
        }
        Update: {
          created_at?: string
          doc_type?: string
          id?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          rider_id?: string
          status?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "rider_documents_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "riders"
            referencedColumns: ["user_id"]
          },
        ]
      }
      rider_locations: {
        Row: {
          lat: number
          lng: number
          rider_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          lat: number
          lng: number
          rider_id: string
          updated_at?: string
        }
        Update: {
          lat?: number
          lng?: number
          rider_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rider_locations_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: true
            referencedRelation: "riders"
            referencedColumns: ["user_id"]
          },
        ]
      }
      rider_payouts: {
        Row: {
          amount_kes: number
          created_at: string
          id: string
          order_count: number
          paid_at: string | null
          reference: string | null
          rider_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          amount_kes: number
          created_at?: string
          id?: string
          order_count: number
          paid_at?: string | null
          reference?: string | null
          rider_id: string
          status?: string
        }
        Update: {
          amount_kes?: number
          created_at?: string
          id?: string
          order_count?: number
          paid_at?: string | null
          reference?: string | null
          rider_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "rider_payouts_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "riders"
            referencedColumns: ["user_id"]
          },
        ]
      }
      rider_private: {
        Row: {
          insurance_expiry: string | null
          licence_no: string | null
          national_id_no: string | null
          rider_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          insurance_expiry?: string | null
          licence_no?: string | null
          national_id_no?: string | null
          rider_id: string
          updated_at?: string
        }
        Update: {
          insurance_expiry?: string | null
          licence_no?: string | null
          national_id_no?: string | null
          rider_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rider_private_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: true
            referencedRelation: "riders"
            referencedColumns: ["user_id"]
          },
        ]
      }
      riders: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          emergency_contact_name: string
          emergency_contact_phone: string
          is_online: boolean
          preferred_zone_id: string | null
          rejection_reason: string | null
          status: string
          updated_at: string
          user_id: string
          vehicle_reg: string | null
          vehicle_type: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          emergency_contact_name: string
          emergency_contact_phone: string
          is_online?: boolean
          preferred_zone_id?: string | null
          rejection_reason?: string | null
          status?: string
          updated_at?: string
          user_id: string
          vehicle_reg?: string | null
          vehicle_type: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          emergency_contact_name?: string
          emergency_contact_phone?: string
          is_online?: boolean
          preferred_zone_id?: string | null
          rejection_reason?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          vehicle_reg?: string | null
          vehicle_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "riders_preferred_zone_id_fkey"
            columns: ["preferred_zone_id"]
            isOneToOne: false
            referencedRelation: "delivery_zones"
            referencedColumns: ["id"]
          },
        ]
      }
      search_log: {
        Row: {
          created_at: string
          id: number
          term: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          term: string
        }
        Update: {
          created_at?: string
          id?: never
          term?: string
        }
        Relationships: []
      }
      support_tickets: {
        Row: {
          admin_reply: string | null
          created_at: string
          id: string
          message: string
          status: string
          subject: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_reply?: string | null
          created_at?: string
          id?: string
          message: string
          status?: string
          subject: string
          user_id: string
        }
        Update: {
          admin_reply?: string | null
          created_at?: string
          id?: string
          message?: string
          status?: string
          subject?: string
          user_id?: string
        }
        Relationships: []
      }
      surge_rules: {
        Row: {
          applies_to: string
          created_at: string
          days: number[]
          end_time: string
          extra_kes: number
          id: string
          is_active: boolean
          name: string
          start_time: string
        }
        ComputedFields: never
        Insert: {
          applies_to: string
          created_at?: string
          days: number[]
          end_time: string
          extra_kes: number
          id?: string
          is_active?: boolean
          name: string
          start_time: string
        }
        Update: {
          applies_to?: string
          created_at?: string
          days?: number[]
          end_time?: string
          extra_kes?: number
          id?: string
          is_active?: boolean
          name?: string
          start_time?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          granted_by: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          granted_by?: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      merchant_ratings: {
        Row: {
          avg_rating: number | null
          merchant_id: string | null
          review_count: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "reviews_merchant_id_fkey"
            columns: ["merchant_id"]
            isOneToOne: false
            referencedRelation: "merchants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      admin_assign_request_rider: {
        Args: { p_request_id: string; p_rider_id: string }
        Returns: undefined
      }
      admin_assign_rider: {
        Args: { p_order_id: string; p_rider_id: string }
        Returns: undefined
      }
      admin_cash_positions: {
        Args: Record<PropertyKey, never>
        Returns: {
          collected_kes: number
          owed_kes: number
          remitted_kes: number
          rider_id: string
          rider_name: string
        }[]
      }
      admin_dashboard: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_generate_settlements: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_mark_paid: {
        Args: { p_id: string; p_kind: string; p_reference: string }
        Returns: undefined
      }
      admin_record_cash_handover: {
        Args: { p_amount: number; p_reference: string; p_rider: string }
        Returns: undefined
      }
      admin_requests_summary: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_resolve_dispute: {
        Args: { p_id: string; p_resolution: string }
        Returns: undefined
      }
      admin_review_flag: {
        Args: { p_id: string; p_note: string; p_status: string }
        Returns: undefined
      }
      admin_review_merchant: {
        Args: { p_decision: string; p_merchant_id: string; p_reason?: string }
        Returns: undefined
      }
      admin_review_refund: {
        Args: {
          p_decision: string
          p_id: string
          p_note?: string
          p_reference?: string
        }
        Returns: undefined
      }
      admin_review_rider: {
        Args: { p_decision: string; p_reason?: string; p_rider_id: string }
        Returns: undefined
      }
      admin_scan_fraud: { Args: Record<PropertyKey, never>; Returns: number }
      admin_set_profile_status: {
        Args: { p_reason: string; p_status: string; p_user: string }
        Returns: undefined
      }
      admin_update_merchant_commercial_settings: {
        Args: { p_merchant_id: string; p_patch: Json }
        Returns: undefined
      }
      book_delivery: {
        Args: {
          p_contact_phone: string
          p_description?: string
          p_dlat: number
          p_dlng: number
          p_drop_address: string
          p_kind: string
          p_parcel_category?: string
          p_pickup_address: string
          p_plat: number
          p_plng: number
          p_recipient_name: string
          p_recipient_phone: string
          p_weight_kg?: number
        }
        Returns: string
      }
      cancel_delivery_request: {
        Args: { p_id: string; p_reason: string }
        Returns: undefined
      }
      current_delivery_fee: {
        Args: { p_zone: string }
        Returns: {
          base_kes: number
          surge_kes: number
          total_kes: number
        }[]
      }
      distance_km: {
        Args: { lat1: number; lat2: number; lng1: number; lng2: number }
        Returns: number
      }
      expire_and_redispatch: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      log_search: { Args: { p_term: string }; Returns: undefined }
      merchant_revenue: {
        Args: { p_merchant_id: string }
        Returns: {
          commission_month_kes: number
          month_kes: number
          today_kes: number
          week_kes: number
        }[]
      }
      open_dispute: {
        Args: { p_order_id: string; p_reason: string }
        Returns: string
      }
      order_tracking: {
        Args: { p_order_id: string }
        Returns: {
          assignment_status: string
          lat: number
          lng: number
          location_updated_at: string
          rider_name: string
          vehicle_type: string
        }[]
      }
      place_order: {
        Args: {
          p_address: string
          p_code?: string
          p_items: Json
          p_lat: number
          p_lng: number
          p_merchant_id: string
          p_notes?: string
          p_payment_method?: string
          p_phone: string
          p_zone_id: string
        }
        Returns: string
      }
      popular_searches: {
        Args: Record<PropertyKey, never>
        Returns: {
          searches: number
          term: string
        }[]
      }
      quote_delivery: {
        Args: {
          p_dlat: number
          p_dlng: number
          p_kind: string
          p_plat: number
          p_plng: number
        }
        Returns: {
          distance_km: number
          fee_kes: number
          rider_fee_kes: number
        }[]
      }
      record_card_result: {
        Args: {
          p_amount_kes: number
          p_receipt: string
          p_reference: string
          p_success: boolean
        }
        Returns: string
      }
      record_mpesa_result: {
        Args: {
          p_amount: number
          p_checkout_request_id: string
          p_desc: string
          p_phone: string
          p_receipt: string
          p_result_code: number
        }
        Returns: string
      }
      request_refund: {
        Args: { p_amount: number; p_order_id: string; p_reason: string }
        Returns: string
      }
      request_tracking: {
        Args: { p_request_id: string }
        Returns: {
          assignment_status: string
          lat: number
          lng: number
          location_updated_at: string
          rider_name: string
          vehicle_type: string
        }[]
      }
      rider_cash_position: {
        Args: Record<PropertyKey, never>
        Returns: {
          collected_kes: number
          owed_kes: number
          remitted_kes: number
        }[]
      }
      rider_deliver: {
        Args: { p_assignment_id: string; p_otp: string }
        Returns: string
      }
      rider_earnings: {
        Args: Record<PropertyKey, never>
        Returns: {
          delivered_total: number
          month_kes: number
          today_kes: number
          week_kes: number
        }[]
      }
      rider_jobs: {
        Args: Record<PropertyKey, never>
        Returns: {
          assignment_id: string
          cash_to_collect_kes: number
          customer_phone: string
          drop_address: string
          drop_lat: number
          drop_lng: number
          expires_at: string
          merchant_address: string
          merchant_lat: number
          merchant_lng: number
          merchant_name: string
          notes: string
          order_no: string
          order_status: string
          rider_fee_kes: number
          status: string
        }[]
      }
      rider_pickup: { Args: { p_assignment_id: string }; Returns: undefined }
      rider_respond: {
        Args: { p_accept: boolean; p_assignment_id: string }
        Returns: string
      }
      search_catalog: {
        Args: {
          p_available_only?: boolean
          p_kind?: Database["public"]["Enums"]["merchant_kind"]
          p_max_price?: number
          p_q: string
          p_zone?: string
        }
        Returns: {
          id: string
          is_open: boolean
          merchant_id: string
          merchant_name: string
          name: string
          price_kes: number
          result_type: string
          score: number
        }[]
      }
      set_order_schedule: {
        Args: { p_order_id: string; p_when: string }
        Returns: undefined
      }
      submit_review: {
        Args: { p_comment?: string; p_order_id: string; p_rating: number }
        Returns: undefined
      }
      update_order_status: {
        Args: { p_note?: string; p_order_id: string; p_to: string }
        Returns: undefined
      }
      validate_discount: {
        Args: { p_code: string; p_subtotal: number }
        Returns: number
      }
    }
    Enums: {
      app_role:
        | "customer"
        | "merchant_owner"
        | "merchant_staff"
        | "rider"
        | "admin"
        | "super_admin"
      merchant_kind:
        | "restaurant"
        | "supermarket"
        | "grocery"
        | "gas"
        | "laundry"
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
      app_role: [
        "customer",
        "merchant_owner",
        "merchant_staff",
        "rider",
        "admin",
        "super_admin",
      ],
      merchant_kind: [
        "restaurant",
        "supermarket",
        "grocery",
        "gas",
        "laundry",
        "other",
      ],
    },
  },
} as const
