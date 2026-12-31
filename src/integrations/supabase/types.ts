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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          details: NonNullable<Json>
          id: string
          store_id: string
          target_id: string | null
          target_type: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          store_id: string
          target_id?: string | null
          target_type: string
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          store_id?: string
          target_id?: string | null
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          payload: NonNullable<Json>
          processed_at: string | null
          status: string
          stripe_event_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          payload?: NonNullable<Json>
          processed_at?: string | null
          status?: string
          stripe_event_id: string
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          payload?: NonNullable<Json>
          processed_at?: string | null
          status?: string
          stripe_event_id?: string
        }
        Relationships: []
      }
      card_cycles: {
        Row: {
          card_id: string
          completed_at: string | null
          created_at: string
          id: string
          program_id: string | null
          redeemed_at: string | null
          reward_snapshot: string
          stamp_balance: number
          stamps_required: number
          started_at: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          completed_at?: string | null
          created_at?: string
          id?: string
          program_id?: string | null
          redeemed_at?: string | null
          reward_snapshot: string
          stamp_balance?: number
          stamps_required: number
          started_at?: string
          store_id: string
        }
        Update: {
          card_id?: string
          completed_at?: string | null
          created_at?: string
          id?: string
          program_id?: string | null
          redeemed_at?: string | null
          reward_snapshot?: string
          stamp_balance?: number
          stamps_required?: number
          started_at?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "card_cycles_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_cycles_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_cycles_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      cards: {
        Row: {
          created_at: string
          customer_id: string
          id: string
          qr_code: string
          status: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          id?: string
          qr_code?: string
          status?: string
          store_id: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          id?: string
          qr_code?: string
          status?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cards_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cards_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      consents: {
        Row: {
          accepted: boolean
          consent_type: string
          customer_id: string
          decided_at: string
          id: string
          policy_version: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          accepted: boolean
          consent_type: string
          customer_id: string
          decided_at?: string
          id?: string
          policy_version: string
          store_id: string
        }
        Update: {
          accepted?: boolean
          consent_type?: string
          customer_id?: string
          decided_at?: string
          id?: string
          policy_version?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "consents_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consents_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_sessions: {
        Row: {
          created_at: string
          customer_id: string
          device_summary: string | null
          expires_at: string
          id: string
          revoked_at: string | null
          store_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          device_summary?: string | null
          expires_at: string
          id?: string
          revoked_at?: string | null
          store_id: string
          token_hash: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          device_summary?: string | null
          expires_at?: string
          id?: string
          revoked_at?: string | null
          store_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_sessions_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_sessions_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          created_at: string
          full_name: string
          id: string
          last_access_at: string | null
          phone_e164: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name: string
          id?: string
          last_access_at?: string | null
          phone_e164: string
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          last_access_at?: string | null
          phone_e164?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      message_logs: {
        Row: {
          actor_user_id: string
          created_at: string
          customer_id: string
          id: string
          sent_at: string | null
          store_id: string
          template_key: string
          whatsapp_opened_at: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id: string
          created_at?: string
          customer_id: string
          id?: string
          sent_at?: string | null
          store_id: string
          template_key: string
          whatsapp_opened_at?: string
        }
        Update: {
          actor_user_id?: string
          created_at?: string
          customer_id?: string
          id?: string
          sent_at?: string | null
          store_id?: string
          template_key?: string
          whatsapp_opened_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_logs_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_logs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      personal_links: {
        Row: {
          created_at: string
          customer_id: string
          expires_at: string
          id: string
          revoked_at: string | null
          store_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          expires_at: string
          id?: string
          revoked_at?: string | null
          store_id: string
          token_hash: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          expires_at?: string
          id?: string
          revoked_at?: string | null
          store_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "personal_links_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "personal_links_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_admins: {
        Row: {
          active: boolean
          created_at: string
          email: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          email: string
        }
        Update: {
          active?: boolean
          created_at?: string
          email?: string
        }
        Relationships: []
      }
      platform_payments: {
        Row: {
          amount: number
          created_at: string
          currency: string
          expires_at: string | null
          external_reference: string
          id: string
          paid_at: string | null
          payment_method: string
          pix_qr_code: string | null
          pix_qr_code_base64: string | null
          plan_key: string
          provider: string
          provider_payment_id: string
          status: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          expires_at?: string | null
          external_reference: string
          id?: string
          paid_at?: string | null
          payment_method: string
          pix_qr_code?: string | null
          pix_qr_code_base64?: string | null
          plan_key?: string
          provider: string
          provider_payment_id: string
          status?: string
          store_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          expires_at?: string | null
          external_reference?: string
          id?: string
          paid_at?: string | null
          payment_method?: string
          pix_qr_code?: string | null
          pix_qr_code_base64?: string | null
          plan_key?: string
          provider?: string
          provider_payment_id?: string
          status?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_payments_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_settings: {
        Row: {
          id: boolean
          monthly_price: number
          trial_days: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          monthly_price?: number
          trial_days?: number
          updated_at?: string
        }
        Update: {
          id?: boolean
          monthly_price?: number
          trial_days?: number
          updated_at?: string
        }
        Relationships: []
      }
      programs: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          id: string
          reward_name: string
          stamps_required: number
          store_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          reward_name: string
          stamps_required: number
          store_id: string
          version: number
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          reward_name?: string
          stamps_required?: number
          store_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "programs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      recovery_requests: {
        Row: {
          attempts: number
          created_at: string
          customer_id: string | null
          decided_at: string | null
          decided_by: string | null
          expires_at: string
          id: string
          pending_session_token_hash: string | null
          status: string
          store_id: string
          verification_code: string | null
          verification_code_hash: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          customer_id?: string | null
          decided_at?: string | null
          decided_by?: string | null
          expires_at?: string
          id?: string
          pending_session_token_hash?: string | null
          status?: string
          store_id: string
          verification_code?: string | null
          verification_code_hash?: string | null
        }
        Update: {
          attempts?: number
          created_at?: string
          customer_id?: string | null
          decided_at?: string | null
          decided_by?: string | null
          expires_at?: string
          id?: string
          pending_session_token_hash?: string | null
          status?: string
          store_id?: string
          verification_code?: string | null
          verification_code_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recovery_requests_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recovery_requests_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      redemptions: {
        Row: {
          created_at: string
          cycle_id: string
          handed_by: string
          id: string
          reward_snapshot: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cycle_id: string
          handed_by: string
          id?: string
          reward_snapshot: string
          store_id: string
        }
        Update: {
          created_at?: string
          cycle_id?: string
          handed_by?: string
          id?: string
          reward_snapshot?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "redemptions_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: true
            referencedRelation: "card_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "redemptions_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      request_limits: {
        Row: {
          key_hash: string
          request_count: number
          scope: string
          updated_at: string
          window_started_at: string
        }
        ComputedFields: never
        Insert: {
          key_hash: string
          request_count: number
          scope: string
          updated_at?: string
          window_started_at: string
        }
        Update: {
          key_hash?: string
          request_count?: number
          scope?: string
          updated_at?: string
          window_started_at?: string
        }
        Relationships: []
      }
      stamp_events: {
        Row: {
          actor_user_id: string | null
          created_at: string
          cycle_id: string
          event_type: string
          id: string
          idempotency_key: string
          quantity: number
          reason: string | null
          reverses_event_id: string | null
          source: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          created_at?: string
          cycle_id: string
          event_type: string
          id?: string
          idempotency_key: string
          quantity?: number
          reason?: string | null
          reverses_event_id?: string | null
          source: string
          store_id: string
        }
        Update: {
          actor_user_id?: string | null
          created_at?: string
          cycle_id?: string
          event_type?: string
          id?: string
          idempotency_key?: string
          quantity?: number
          reason?: string | null
          reverses_event_id?: string | null
          source?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stamp_events_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "card_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stamp_events_reverses_event_id_fkey"
            columns: ["reverses_event_id"]
            isOneToOne: false
            referencedRelation: "stamp_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stamp_events_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      stamp_requests: {
        Row: {
          answered_at: string | null
          answered_by: string | null
          card_id: string
          created_at: string
          expires_at: string
          id: string
          status: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          answered_at?: string | null
          answered_by?: string | null
          card_id: string
          created_at?: string
          expires_at?: string
          id?: string
          status?: string
          store_id: string
        }
        Update: {
          answered_at?: string | null
          answered_by?: string | null
          card_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          status?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stamp_requests_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stamp_requests_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_drafts: {
        Row: {
          answers: NonNullable<Json>
          created_at: string
          expires_at: string
          id: string
          owner_id: string
          updated_at: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          created_at?: string
          expires_at?: string
          id?: string
          owner_id: string
          updated_at?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Update: {
          answers?: NonNullable<Json>
          created_at?: string
          expires_at?: string
          id?: string
          owner_id?: string
          updated_at?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Relationships: []
      }
      store_members: {
        Row: {
          created_at: string
          id: string
          invited_email: string | null
          last_seen_at: string | null
          role: string
          status: string
          store_id: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invited_email?: string | null
          last_seen_at?: string | null
          role: string
          status?: string
          store_id: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          invited_email?: string | null
          last_seen_at?: string | null
          role?: string
          status?: string
          store_id?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "store_members_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      stores: {
        Row: {
          brand_color: string
          business_type: string
          created_at: string
          id: string
          inactive_days: number
          logo_url: string | null
          max_stamps_per_day: number
          name: string
          owner_id: string
          slug: string
          stamp_interval_minutes: number
          timezone: string
          updated_at: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
        }
        ComputedFields: never
        Insert: {
          brand_color?: string
          business_type?: string
          created_at?: string
          id?: string
          inactive_days?: number
          logo_url?: string | null
          max_stamps_per_day?: number
          name: string
          owner_id: string
          slug: string
          stamp_interval_minutes?: number
          timezone?: string
          updated_at?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Update: {
          brand_color?: string
          business_type?: string
          created_at?: string
          id?: string
          inactive_days?: number
          logo_url?: string | null
          max_stamps_per_day?: number
          name?: string
          owner_id?: string
          slug?: string
          stamp_interval_minutes?: number
          timezone?: string
          updated_at?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean
          created_at: string
          current_period_ends_at: string | null
          id: string
          mercadopago_external_reference: string | null
          mercadopago_preapproval_id: string | null
          payment_method: string | null
          payment_provider: string | null
          plan_key: string
          status: string
          store_id: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          trial_ends_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_ends_at?: string | null
          id?: string
          mercadopago_external_reference?: string | null
          mercadopago_preapproval_id?: string | null
          payment_method?: string | null
          payment_provider?: string | null
          plan_key?: string
          status?: string
          store_id: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          trial_ends_at?: string | null
          updated_at?: string
        }
        Update: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_ends_at?: string | null
          id?: string
          mercadopago_external_reference?: string | null
          mercadopago_preapproval_id?: string | null
          payment_method?: string | null
          payment_provider?: string | null
          plan_key?: string
          status?: string
          store_id?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          trial_ends_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: true
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _assert_stamp_limit: { Args: { p_cycle_id: string }; Returns: undefined }
      consume_request_limit: {
        Args: {
          p_key_hash: string
          p_max_requests: number
          p_scope: string
          p_window_seconds: number
        }
        Returns: boolean
      }
      create_store: {
        Args: {
          p_brand_color?: string
          p_business_type: string
          p_name: string
          p_reward_name: string
          p_slug: string
          p_stamps_required: number
          p_utm_campaign?: string
          p_utm_content?: string
          p_utm_medium?: string
          p_utm_source?: string
        }
        Returns: string
      }
      customer_card_snapshot: {
        Args: { p_session_hash: string }
        Returns: Json
      }
      customer_create_personal_link: {
        Args: { p_session_hash: string }
        Returns: Json
      }
      customer_redeem_personal_link: {
        Args: { p_session_token_hash: string; p_token_hash: string }
        Returns: Json
      }
      customer_register: {
        Args: {
          p_full_name: string
          p_phone_e164: string
          p_privacy_version: string
          p_promotions_opt_in: boolean
          p_session_hash: string
          p_store_slug: string
        }
        Returns: Json
      }
      customer_request_recovery: {
        Args: {
          p_pending_session_token_hash: string
          p_phone_e164: string
          p_store_slug: string
          p_verification_code: string
        }
        Returns: undefined
      }
      customer_request_stamp: {
        Args: { p_request_id: string; p_session_hash: string }
        Returns: string
      }
      customer_expire_stamp_requests: {
        Args: { p_session_hash: string }
        Returns: number
      }
      customer_set_promotions: {
        Args: {
          p_accepted: boolean
          p_policy_version: string
          p_session_hash: string
        }
        Returns: undefined
      }
      deliver_reward: { Args: { p_cycle_id: string }; Returns: string }
      is_store_member: { Args: { p_store_id: string }; Returns: boolean }
      is_store_owner: { Args: { p_store_id: string }; Returns: boolean }
      owner_anonymize_customer: {
        Args: { p_customer_id: string }
        Returns: undefined
      }
      owner_change_customer_phone: {
        Args: { p_customer_id: string; p_phone_e164: string }
        Returns: undefined
      }
      owner_delete_customers: {
        Args: { p_customer_ids: string[] }
        Returns: number
      }
      public_store_card: {
        Args: { p_slug: string }
        Returns: {
          brand_color: string
          logo_url: string
          reward_name: string
          stamps_required: number
          store_id: string
          store_name: string
          store_slug: string
          timezone: string
        }[]
      }
      respond_stamp_request: {
        Args: { p_approve: boolean; p_request_id: string }
        Returns: Json
      }
      reverse_stamp: {
        Args: { p_event_id: string; p_reason: string }
        Returns: string
      }
      staff_confirm_message_sent: {
        Args: { p_customer_id: string; p_template_key: string }
        Returns: undefined
      }
      staff_create_customer: {
        Args: {
          p_full_name: string
          p_phone_e164: string
          p_privacy_version: string
          p_promotions_opt_in?: boolean
          p_store_id: string
        }
        Returns: string
      }
      staff_create_personal_link: {
        Args: { p_customer_id: string }
        Returns: string
      }
      staff_decide_recovery: {
        Args: {
          p_approve: boolean
          p_request_id: string
          p_verification_code?: string
        }
        Returns: boolean
      }
      staff_record_message_open: {
        Args: { p_customer_id: string; p_template_key: string }
        Returns: undefined
      }
      staff_stamp: {
        Args: {
          p_card_id: string
          p_idempotency_key: string
          p_source: string
          p_store_id: string
        }
        Returns: Json
      }
      update_store_card: {
        Args: {
          p_brand_color: string
          p_reward_name: string
          p_stamps_required: number
          p_store_id: string
        }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
