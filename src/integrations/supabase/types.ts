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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      blog_posts: {
        Row: {
          author: string
          body: string[]
          category: string
          created_at: string
          excerpt: string
          id: string
          image: string
          published: boolean
          published_at: string
          reading_minutes: number
          slug: string
          title: string
          updated_at: string
        }
        Insert: {
          author?: string
          body?: string[]
          category?: string
          created_at?: string
          excerpt?: string
          id?: string
          image?: string
          published?: boolean
          published_at?: string
          reading_minutes?: number
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          author?: string
          body?: string[]
          category?: string
          created_at?: string
          excerpt?: string
          id?: string
          image?: string
          published?: boolean
          published_at?: string
          reading_minutes?: number
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          blurb: string
          created_at: string
          icon: string
          id: string
          label: string
          slug: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          blurb?: string
          created_at?: string
          icon?: string
          id?: string
          label: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          blurb?: string
          created_at?: string
          icon?: string
          id?: string
          label?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      newsletter_subscribers: {
        Row: {
          created_at: string
          email: string
          first_name: string | null
          id: string
          source: string
        }
        Insert: {
          created_at?: string
          email: string
          first_name?: string | null
          id?: string
          source?: string
        }
        Update: {
          created_at?: string
          email?: string
          first_name?: string | null
          id?: string
          source?: string
        }
        Relationships: []
      }
      opportunity_submissions: {
        Row: {
          category_slug: string | null
          country: string | null
          created_at: string
          deadline: string | null
          funding: string | null
          id: string
          official_url: string | null
          organization: string
          status: string
          submitter_email: string
          summary: string
          title: string
        }
        Insert: {
          category_slug?: string | null
          country?: string | null
          created_at?: string
          deadline?: string | null
          funding?: string | null
          id?: string
          official_url?: string | null
          organization: string
          status?: string
          submitter_email: string
          summary: string
          title: string
        }
        Update: {
          category_slug?: string | null
          country?: string | null
          created_at?: string
          deadline?: string | null
          funding?: string | null
          id?: string
          official_url?: string | null
          organization?: string
          status?: string
          submitter_email?: string
          summary?: string
          title?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          country_id: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          country_id?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          country_id?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
        ]
      }
      regions: {
        Row: {
          created_at: string
          id: string
          name: string
          slug: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      countries: {
        Row: {
          created_at: string
          id: string
          iso2: string
          name: string
          region_id: string | null
          slug: string
        }
        Insert: {
          created_at?: string
          id?: string
          iso2: string
          name: string
          region_id?: string | null
          slug: string
        }
        Update: {
          created_at?: string
          id?: string
          iso2?: string
          name?: string
          region_id?: string | null
          slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "countries_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
        ]
      }
      degree_levels: {
        Row: {
          created_at: string
          id: string
          name: string
          slug: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      fields_of_study: {
        Row: {
          created_at: string
          id: string
          name: string
          slug: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          slug: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          slug?: string
        }
        Relationships: []
      }
      bookmarks: {
        Row: {
          created_at: string
          opportunity_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          opportunity_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          opportunity_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookmarks_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookmarks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      media: {
        Row: {
          alt_text: string | null
          bucket: string
          created_at: string
          height: number | null
          id: string
          mime_type: string | null
          path: string
          size_bytes: number | null
          uploaded_by: string | null
          url: string
          width: number | null
        }
        Insert: {
          alt_text?: string | null
          bucket?: string
          created_at?: string
          height?: number | null
          id?: string
          mime_type?: string | null
          path: string
          size_bytes?: number | null
          uploaded_by?: string | null
          url: string
          width?: number | null
        }
        Update: {
          alt_text?: string | null
          bucket?: string
          created_at?: string
          height?: number | null
          id?: string
          mime_type?: string | null
          path?: string
          size_bytes?: number | null
          uploaded_by?: string | null
          url?: string
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "media_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          created_at: string
          details: string | null
          id: string
          opportunity_id: string | null
          reason: string
          reporter_email: string | null
          reporter_id: string | null
          resolved_at: string | null
          status: Database["public"]["Enums"]["report_status"]
        }
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          opportunity_id?: string | null
          reason: string
          reporter_email?: string | null
          reporter_id?: string | null
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["report_status"]
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          opportunity_id?: string | null
          reason?: string
          reporter_email?: string | null
          reporter_id?: string | null
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["report_status"]
        }
        Relationships: [
          {
            foreignKeyName: "reports_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunity_levels: {
        Row: {
          level_id: string
          opportunity_id: string
        }
        Insert: {
          level_id: string
          opportunity_id: string
        }
        Update: {
          level_id?: string
          opportunity_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "opportunity_levels_level_id_fkey"
            columns: ["level_id"]
            isOneToOne: false
            referencedRelation: "degree_levels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunity_levels_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunity_fields: {
        Row: {
          field_id: string
          opportunity_id: string
        }
        Insert: {
          field_id: string
          opportunity_id: string
        }
        Update: {
          field_id?: string
          opportunity_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "opportunity_fields_field_id_fkey"
            columns: ["field_id"]
            isOneToOne: false
            referencedRelation: "fields_of_study"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunity_fields_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunity_countries: {
        Row: {
          country_id: string
          opportunity_id: string
        }
        Insert: {
          country_id: string
          opportunity_id: string
        }
        Update: {
          country_id?: string
          opportunity_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "opportunity_countries_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunity_countries_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunity_faqs: {
        Row: {
          answer: string
          created_at: string
          id: string
          opportunity_id: string
          question: string
          sort_order: number
        }
        Insert: {
          answer: string
          created_at?: string
          id?: string
          opportunity_id: string
          question: string
          sort_order?: number
        }
        Update: {
          answer?: string
          created_at?: string
          id?: string
          opportunity_id?: string
          question?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "opportunity_faqs_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunities: {
        Row: {
          application_url: string | null
          author_id: string | null
          benefits: string[]
          category_slug: string
          content_html: string | null
          country: string
          cover_image_alt: string | null
          created_at: string
          application_fee_note: string | null
          deadline: string | null
          deadline_confidence: string | null
          deadline_is_rolling: boolean
          deadline_note: string | null
          documents: string[]
          eligibility: string[]
          eligibility_summary: string | null
          excerpt: string
          expires_at: string | null
          featured: boolean
          funding: string
          funding_amount: string | null
          funding_details: string | null
          funding_type: Database["public"]["Enums"]["funding_type"]
          host_country_id: string | null
          id: string
          image: string
          is_test_data: boolean
          is_verified: boolean
          needs_verification: boolean
          official_url: string
          official_url_is_placeholder: boolean
          organization_id: string | null
          og_image_url: string | null
          organizer: string
          overview: string[]
          process: string[]
          published: boolean
          published_at: string | null
          reading_minutes: number
          save_count: number
          scheduled_for: string | null
          seo_description: string | null
          seo_title: string | null
          slug: string
          source_url: string | null
          start_date: string | null
          status: Database["public"]["Enums"]["content_status"]
          title: string
          trending: boolean
          updated_at: string
          verified_at: string | null
          view_count: number
        }
        Insert: {
          application_fee_note?: string | null
          application_url?: string | null
          author_id?: string | null
          benefits?: string[]
          category_slug: string
          content_html?: string | null
          country?: string
          cover_image_alt?: string | null
          created_at?: string
          deadline?: string | null
          deadline_confidence?: string | null
          deadline_is_rolling?: boolean
          deadline_note?: string | null
          documents?: string[]
          eligibility?: string[]
          eligibility_summary?: string | null
          excerpt?: string
          expires_at?: string | null
          featured?: boolean
          funding?: string
          funding_amount?: string | null
          funding_details?: string | null
          funding_type?: Database["public"]["Enums"]["funding_type"]
          host_country_id?: string | null
          id?: string
          image?: string
          is_test_data?: boolean
          is_verified?: boolean
          needs_verification?: boolean
          official_url?: string
          official_url_is_placeholder?: boolean
          og_image_url?: string | null
          organization_id?: string | null
          organizer?: string
          overview?: string[]
          process?: string[]
          published?: boolean
          published_at?: string | null
          reading_minutes?: number
          save_count?: number
          scheduled_for?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          source_url?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["content_status"]
          title: string
          trending?: boolean
          updated_at?: string
          verified_at?: string | null
          view_count?: number
        }
        Update: {
          application_fee_note?: string | null
          application_url?: string | null
          author_id?: string | null
          benefits?: string[]
          category_slug?: string
          content_html?: string | null
          country?: string
          cover_image_alt?: string | null
          created_at?: string
          deadline?: string | null
          deadline_confidence?: string | null
          deadline_is_rolling?: boolean
          deadline_note?: string | null
          documents?: string[]
          eligibility?: string[]
          eligibility_summary?: string | null
          excerpt?: string
          expires_at?: string | null
          featured?: boolean
          funding?: string
          funding_amount?: string | null
          funding_details?: string | null
          funding_type?: Database["public"]["Enums"]["funding_type"]
          host_country_id?: string | null
          id?: string
          image?: string
          is_test_data?: boolean
          is_verified?: boolean
          needs_verification?: boolean
          official_url?: string
          official_url_is_placeholder?: boolean
          og_image_url?: string | null
          organization_id?: string | null
          organizer?: string
          overview?: string[]
          process?: string[]
          published?: boolean
          published_at?: string | null
          reading_minutes?: number
          save_count?: number
          scheduled_for?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          source_url?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["content_status"]
          title?: string
          trending?: boolean
          updated_at?: string
          verified_at?: string | null
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "opportunities_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_category_slug_fkey"
            columns: ["category_slug"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "opportunities_host_country_id_fkey"
            columns: ["host_country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
        ]
      }
      ad_slots: {
        Row: {
          clicks: number
          created_at: string
          ends_at: string | null
          html: string | null
          id: string
          image_url: string | null
          impressions: number
          is_active: boolean
          placement: string
          sort_order: number
          starts_at: string | null
          target_url: string | null
          title: string | null
          updated_at: string
        }
        Insert: {
          clicks?: number
          created_at?: string
          ends_at?: string | null
          html?: string | null
          id?: string
          image_url?: string | null
          impressions?: number
          is_active?: boolean
          placement: string
          sort_order?: number
          starts_at?: string | null
          target_url?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          clicks?: number
          created_at?: string
          ends_at?: string | null
          html?: string | null
          id?: string
          image_url?: string | null
          impressions?: number
          is_active?: boolean
          placement?: string
          sort_order?: number
          starts_at?: string | null
          target_url?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      partners: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          logo_url: string | null
          name: string
          sort_order: number
          website_url: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name: string
          sort_order?: number
          website_url?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name?: string
          sort_order?: number
          website_url?: string | null
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          key: string
          updated_at: string
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          value: Json
        }
        Update: {
          key?: string
          updated_at?: string
          value?: Json
        }
        Relationships: []
      }
      redirects: {
        Row: {
          created_at: string
          from_path: string
          id: string
          status_code: number
          to_path: string
        }
        Insert: {
          created_at?: string
          from_path: string
          id?: string
          status_code?: number
          to_path: string
        }
        Update: {
          created_at?: string
          from_path?: string
          id?: string
          status_code?: number
          to_path?: string
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          diff: Json | null
          entity: string
          entity_id: string | null
          id: string
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          diff?: Json | null
          entity: string
          entity_id?: string | null
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          diff?: Json | null
          entity?: string
          entity_id?: string | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      newsletters: {
        Row: {
          content_html: string
          created_at: string
          created_by: string | null
          error_message: string | null
          id: string
          preview_text: string | null
          recipient_count: number
          scheduled_for: string | null
          sent_at: string | null
          status: Database["public"]["Enums"]["newsletter_status"]
          subject: string
          updated_at: string
        }
        Insert: {
          content_html?: string
          created_at?: string
          created_by?: string | null
          error_message?: string | null
          id?: string
          preview_text?: string | null
          recipient_count?: number
          scheduled_for?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["newsletter_status"]
          subject: string
          updated_at?: string
        }
        Update: {
          content_html?: string
          created_at?: string
          created_by?: string | null
          error_message?: string | null
          id?: string
          preview_text?: string | null
          recipient_count?: number
          scheduled_for?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["newsletter_status"]
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "newsletters_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_messages: {
        Row: {
          created_at: string
          email: string
          id: string
          message: string
          name: string
          status: string
          subject: string | null
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
          status?: string
          subject?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
          status?: string
          subject?: string | null
        }
        Relationships: []
      }
      organizations: {
        Row: {
          country: string | null
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          logo_url: string | null
          name: string
          slug: string
          updated_at: string
          website_url: string | null
        }
        Insert: {
          country?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name: string
          slug: string
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          country?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name?: string
          slug?: string
          updated_at?: string
          website_url?: string | null
        }
        Relationships: []
      }
      pages: {
        Row: {
          content_html: string
          created_at: string
          id: string
          slug: string
          status: Database["public"]["Enums"]["content_status"]
          title: string
          updated_at: string
        }
        Insert: {
          content_html?: string
          created_at?: string
          id?: string
          slug: string
          status?: Database["public"]["Enums"]["content_status"]
          title: string
          updated_at?: string
        }
        Update: {
          content_html?: string
          created_at?: string
          id?: string
          slug?: string
          status?: Database["public"]["Enums"]["content_status"]
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      events: {
        Row: {
          created_at: string
          entity: string | null
          entity_id: string | null
          id: number
          meta: Json | null
          query: string | null
          type: string
        }
        Insert: {
          created_at?: string
          entity?: string | null
          entity_id?: string | null
          id?: number
          meta?: Json | null
          query?: string | null
          type: string
        }
        Update: {
          created_at?: string
          entity?: string | null
          entity_id?: string | null
          id?: number
          meta?: Json | null
          query?: string | null
          type?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      is_admin: { Args: never; Returns: boolean }
      is_staff: { Args: never; Returns: boolean }
      track_ad: { Args: { p_id: string; p_kind: string }; Returns: undefined }
      unsubscribe_newsletter: { Args: { p_email: string }; Returns: boolean }
    }
    Enums: {
      content_status: "draft" | "in_review" | "scheduled" | "published" | "archived"
      newsletter_status: "draft" | "scheduled" | "sending" | "sent" | "failed"
      funding_type:
        | "fully_funded"
        | "partially_funded"
        | "paid"
        | "free"
        | "self_funded"
        | "unspecified"
      report_status: "open" | "reviewing" | "resolved" | "dismissed"
      user_role: "super_admin" | "admin" | "editor" | "author" | "user"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      content_status: ["draft", "in_review", "scheduled", "published", "archived"],
      funding_type: [
        "fully_funded",
        "partially_funded",
        "paid",
        "free",
        "self_funded",
        "unspecified",
      ],
      newsletter_status: ["draft", "scheduled", "sending", "sent", "failed"],
      report_status: ["open", "reviewing", "resolved", "dismissed"],
      user_role: ["super_admin", "admin", "editor", "author", "user"],
    },
  },
} as const
