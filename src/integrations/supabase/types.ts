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
      activity_logs: {
        Row: {
          activity_date: string
          activity_type: string
          created_at: string
          distance_km: number | null
          duration_minutes: number
          external_id: string | null
          id: string
          intensity: string | null
          kind: string
          note: string
          source: string
          steps: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity_date: string
          activity_type: string
          created_at?: string
          distance_km?: number | null
          duration_minutes?: number
          external_id?: string | null
          id?: string
          intensity?: string | null
          kind?: string
          note?: string
          source?: string
          steps?: number | null
          user_id?: string
        }
        Update: {
          activity_date?: string
          activity_type?: string
          created_at?: string
          distance_km?: number | null
          duration_minutes?: number
          external_id?: string | null
          id?: string
          intensity?: string | null
          kind?: string
          note?: string
          source?: string
          steps?: number | null
          user_id?: string
        }
        Relationships: []
      }
      analytics_events: {
        Row: {
          created_at: string
          event_name: string
          id: string
          path: string | null
          referrer_host: string | null
          session_id: string
          signed_in: boolean
          visitor_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_name: string
          id?: string
          path?: string | null
          referrer_host?: string | null
          session_id: string
          signed_in?: boolean
          visitor_id: string
        }
        Update: {
          created_at?: string
          event_name?: string
          id?: string
          path?: string | null
          referrer_host?: string | null
          session_id?: string
          signed_in?: boolean
          visitor_id?: string
        }
        Relationships: []
      }
      book_lessons: {
        Row: {
          book_id: string
          content: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          book_id: string
          content: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Update: {
          book_id?: string
          content?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "book_lessons_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
        ]
      }
      books: {
        Row: {
          author: string
          created_at: string
          id: string
          status: string
          title: string
          total_pages: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          author?: string
          created_at?: string
          id?: string
          status?: string
          title: string
          total_pages?: number | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          author?: string
          created_at?: string
          id?: string
          status?: string
          title?: string
          total_pages?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      custom_quotes: {
        Row: {
          author: string
          created_at: string
          id: string
          text: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          author?: string
          created_at?: string
          id?: string
          text: string
          user_id?: string
        }
        Update: {
          author?: string
          created_at?: string
          id?: string
          text?: string
          user_id?: string
        }
        Relationships: []
      }
      habit_completions: {
        Row: {
          completed_on: string
          created_at: string
          habit_id: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_on: string
          created_at?: string
          habit_id: string
          id?: string
          user_id?: string
        }
        Update: {
          completed_on?: string
          created_at?: string
          habit_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "habit_completions_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          },
        ]
      }
      habits: {
        Row: {
          archived_at: string | null
          category: string
          created_at: string
          description: string
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          category?: string
          created_at?: string
          description?: string
          id?: string
          name: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived_at?: string | null
          category?: string
          created_at?: string
          description?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      journal_entries: {
        Row: {
          achievements: string
          content: string
          created_at: string
          entry_date: string
          id: string
          improvements: string
          lessons: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          achievements?: string
          content?: string
          created_at?: string
          entry_date: string
          id?: string
          improvements?: string
          lessons?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          achievements?: string
          content?: string
          created_at?: string
          entry_date?: string
          id?: string
          improvements?: string
          lessons?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      monthly_reflections: {
        Row: {
          content: string
          created_at: string
          generated_at: string
          id: string
          month: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          generated_at?: string
          id?: string
          month: string
          user_id?: string
        }
        Update: {
          content?: string
          created_at?: string
          generated_at?: string
          id?: string
          month?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          current_quote_id: number | null
          display_name: string
          id: string
          seen_quote_ids: number[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_quote_id?: number | null
          display_name?: string
          id: string
          seen_quote_ids?: number[]
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_quote_id?: number | null
          display_name?: string
          id?: string
          seen_quote_ids?: number[]
          updated_at?: string
        }
        Relationships: []
      }
      reading_sessions: {
        Row: {
          book_id: string
          created_at: string
          id: string
          minutes: number | null
          note: string
          pages_read: number
          session_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          book_id: string
          created_at?: string
          id?: string
          minutes?: number | null
          note?: string
          pages_read?: number
          session_date: string
          user_id?: string
        }
        Update: {
          book_id?: string
          created_at?: string
          id?: string
          minutes?: number | null
          note?: string
          pages_read?: number
          session_date?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reading_sessions_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
        ]
      }
      reward_accounts: {
        Row: {
          accent: string
          atlas_theme: boolean
          rest_balance: number
          rest_earned: number
          selected_title: string | null
          timezone: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accent?: string
          atlas_theme?: boolean
          rest_balance?: number
          rest_earned?: number
          selected_title?: string | null
          timezone: string
          user_id: string
        }
        Update: {
          accent?: string
          atlas_theme?: boolean
          rest_balance?: number
          rest_earned?: number
          selected_title?: string | null
          timezone?: string
          user_id?: string
        }
        Relationships: []
      }
      reward_awards: {
        Row: {
          award: string
          earned_at: string
          seen_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          award: string
          earned_at?: string
          seen_at?: string | null
          user_id: string
        }
        Update: {
          award?: string
          earned_at?: string
          seen_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      reward_days: {
        Row: {
          day: string
          points: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          day: string
          points: number
          user_id: string
        }
        Update: {
          day?: string
          points?: number
          user_id?: string
        }
        Relationships: []
      }
      reward_entries: {
        Row: {
          entered_at: string
          entry_date: string
          entry_key: string
          kind: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          entered_at: string
          entry_date: string
          entry_key: string
          kind: string
          user_id: string
        }
        Update: {
          entered_at?: string
          entry_date?: string
          entry_key?: string
          kind?: string
          user_id?: string
        }
        Relationships: []
      }
      reward_rest_days: {
        Row: {
          day: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          day: string
          user_id: string
        }
        Update: {
          day?: string
          user_id?: string
        }
        Relationships: []
      }
      sleep_logs: {
        Row: {
          bedtime: string | null
          created_at: string
          external_id: string | null
          hours: number
          id: string
          note: string
          quality: number | null
          sleep_date: string
          source: string
          user_id: string
          wake_time: string | null
        }
        ComputedFields: never
        Insert: {
          bedtime?: string | null
          created_at?: string
          external_id?: string | null
          hours: number
          id?: string
          note?: string
          quality?: number | null
          sleep_date: string
          source?: string
          user_id?: string
          wake_time?: string | null
        }
        Update: {
          bedtime?: string | null
          created_at?: string
          external_id?: string | null
          hours?: number
          id?: string
          note?: string
          quality?: number | null
          sleep_date?: string
          source?: string
          user_id?: string
          wake_time?: string | null
        }
        Relationships: []
      }
      tasks: {
        Row: {
          completed_at: string | null
          created_at: string
          due_on: string
          id: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          due_on: string
          id?: string
          title: string
          user_id?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          due_on?: string
          id?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_analytics_summary: {
        Args: { _from: string; _to: string }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      my_rewards: {
        Args: {
          _accent?: string
          _ack?: boolean
          _rest?: string
          _theme?: boolean
          _timezone?: string
          _title?: string
        }
        Returns: Json
      }
      reward_daily_points: {
        Args: {
          _exercise: boolean
          _habits: number
          _journal: boolean
          _reading: boolean
          _sleep: boolean
        }
        Returns: number
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
