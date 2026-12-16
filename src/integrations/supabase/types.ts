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
      accounting_rates: {
        Row: {
          id: number
          standby_fee: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          standby_fee?: number | null
          updated_at?: string
        }
        Update: {
          id?: number
          standby_fee?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      company_settings: {
        Row: {
          afternoon_departure_time: string
          company_phone: string | null
          id: number
          morning_arrival_time: string
          sms_auto_send: boolean
          sms_enabled: boolean
          sms_notify_passengers: boolean
          sms_provider: string | null
          sms_sender: string | null
          updated_at: string
          workplace_address: string
          workplace_lat: number
          workplace_lng: number
          workplace_name: string
        }
        ComputedFields: never
        Insert: {
          afternoon_departure_time?: string
          company_phone?: string | null
          id?: number
          morning_arrival_time?: string
          sms_auto_send?: boolean
          sms_enabled?: boolean
          sms_notify_passengers?: boolean
          sms_provider?: string | null
          sms_sender?: string | null
          updated_at?: string
          workplace_address?: string
          workplace_lat?: number
          workplace_lng?: number
          workplace_name?: string
        }
        Update: {
          afternoon_departure_time?: string
          company_phone?: string | null
          id?: number
          morning_arrival_time?: string
          sms_auto_send?: boolean
          sms_enabled?: boolean
          sms_notify_passengers?: boolean
          sms_provider?: string | null
          sms_sender?: string | null
          updated_at?: string
          workplace_address?: string
          workplace_lat?: number
          workplace_lng?: number
          workplace_name?: string
        }
        Relationships: []
      }
      deletion_requests: {
        Row: {
          actor_id: string
          created_at: string
          deadline: string
          entity: string
          id: string
          previous_active: boolean | null
          record_id: string
          restored_at: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          deadline?: string
          entity: string
          id?: string
          previous_active?: boolean | null
          record_id: string
          restored_at?: string | null
        }
        Update: {
          actor_id?: string
          created_at?: string
          deadline?: string
          entity?: string
          id?: string
          previous_active?: boolean | null
          record_id?: string
          restored_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deletion_requests_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      driver_documents: {
        Row: {
          created_at: string
          deleted_at: string | null
          document_number: string | null
          document_type: string
          driver_id: string
          expires_on: string
          id: string
          notes: string | null
          warning_days: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          document_number?: string | null
          document_type: string
          driver_id: string
          expires_on: string
          id?: string
          notes?: string | null
          warning_days?: number
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          document_number?: string | null
          document_type?: string
          driver_id?: string
          expires_on?: string
          id?: string
          notes?: string | null
          warning_days?: number
        }
        Relationships: [
          {
            foreignKeyName: "driver_documents_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["id"]
          },
        ]
      }
      drivers: {
        Row: {
          created_at: string
          emergency_phone: string | null
          id: string
          monthly_salary: number
          start_address: string | null
          start_lat: number | null
          start_lng: number | null
          vehicle_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emergency_phone?: string | null
          id: string
          monthly_salary?: number
          start_address?: string | null
          start_lat?: number | null
          start_lng?: number | null
          vehicle_id?: string | null
        }
        Update: {
          created_at?: string
          emergency_phone?: string | null
          id?: string
          monthly_salary?: number
          start_address?: string | null
          start_lat?: number | null
          start_lng?: number | null
          vehicle_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "drivers_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "drivers_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      employees: {
        Row: {
          created_at: string
          department: string | null
          gender: string | null
          home_address: string | null
          home_lat: number | null
          home_lng: number | null
          id: string
          transport_preference: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          department?: string | null
          gender?: string | null
          home_address?: string | null
          home_lat?: number | null
          home_lng?: number | null
          id: string
          transport_preference?: string
        }
        Update: {
          created_at?: string
          department?: string | null
          gender?: string | null
          home_address?: string | null
          home_lat?: number | null
          home_lng?: number | null
          id?: string
          transport_preference?: string
        }
        Relationships: [
          {
            foreignKeyName: "employees_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      flight_travelers: {
        Row: {
          created_at: string
          deleted_at: string | null
          full_name: string
          id: string
          notes: string | null
          outbound_date: string | null
          outbound_destination: string | null
          outbound_file: string | null
          outbound_number: string | null
          outbound_origin: string | null
          outbound_ticket: string | null
          outbound_time: string | null
          phone: string | null
          return_date: string | null
          return_destination: string | null
          return_file: string | null
          return_number: string | null
          return_origin: string | null
          return_ticket: string | null
          return_time: string | null
          traveler_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          full_name: string
          id?: string
          notes?: string | null
          outbound_date?: string | null
          outbound_destination?: string | null
          outbound_file?: string | null
          outbound_number?: string | null
          outbound_origin?: string | null
          outbound_ticket?: string | null
          outbound_time?: string | null
          phone?: string | null
          return_date?: string | null
          return_destination?: string | null
          return_file?: string | null
          return_number?: string | null
          return_origin?: string | null
          return_ticket?: string | null
          return_time?: string | null
          traveler_id?: string | null
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          full_name?: string
          id?: string
          notes?: string | null
          outbound_date?: string | null
          outbound_destination?: string | null
          outbound_file?: string | null
          outbound_number?: string | null
          outbound_origin?: string | null
          outbound_ticket?: string | null
          outbound_time?: string | null
          phone?: string | null
          return_date?: string | null
          return_destination?: string | null
          return_file?: string | null
          return_number?: string | null
          return_origin?: string | null
          return_ticket?: string | null
          return_time?: string | null
          traveler_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "flight_traveler_person_fk"
            columns: ["traveler_id"]
            isOneToOne: false
            referencedRelation: "travel_people"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          created_at: string
          deleted_at: string | null
          id: string
          read_at: string | null
          replied_at: string | null
          reply: string | null
          sender_id: string
          sender_name: string
          sender_role: Database["public"]["Enums"]["app_role"]
          subject: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          read_at?: string | null
          replied_at?: string | null
          reply?: string | null
          sender_id: string
          sender_name?: string
          sender_role?: Database["public"]["Enums"]["app_role"]
          subject: string
        }
        Update: {
          body?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          read_at?: string | null
          replied_at?: string | null
          reply?: string | null
          sender_id?: string
          sender_name?: string
          sender_role?: Database["public"]["Enums"]["app_role"]
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mission_stops: {
        Row: {
          address: string | null
          employee_id: string | null
          eta: string | null
          flight_traveler_id: string | null
          id: string
          lat: number | null
          lng: number | null
          mission_id: string
          passenger_name: string
          passenger_phone: string | null
          seq: number
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          employee_id?: string | null
          eta?: string | null
          flight_traveler_id?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          mission_id: string
          passenger_name: string
          passenger_phone?: string | null
          seq: number
        }
        Update: {
          address?: string | null
          employee_id?: string | null
          eta?: string | null
          flight_traveler_id?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          mission_id?: string
          passenger_name?: string
          passenger_phone?: string | null
          seq?: number
        }
        Relationships: [
          {
            foreignKeyName: "mission_stops_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mission_stops_flight_traveler_id_fkey"
            columns: ["flight_traveler_id"]
            isOneToOne: false
            referencedRelation: "flight_travelers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mission_stops_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "missions"
            referencedColumns: ["id"]
          },
        ]
      }
      missions: {
        Row: {
          arrival_time: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          departure_time: string
          destination_label: string
          destination_lat: number | null
          destination_lng: number | null
          distance_km: number | null
          driver_id: string
          driver_name: string
          driver_phone: string | null
          duration_min: number | null
          fee: number | null
          id: string
          kind: string
          mission_date: string
          notes: string | null
          origin_label: string
          origin_lat: number | null
          origin_lng: number | null
          route_geometry: Json | null
          sms_sent_at: string | null
          status: string
          vehicle_id: string | null
          vehicle_label: string | null
        }
        ComputedFields: never
        Insert: {
          arrival_time?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          departure_time: string
          destination_label: string
          destination_lat?: number | null
          destination_lng?: number | null
          distance_km?: number | null
          driver_id: string
          driver_name?: string
          driver_phone?: string | null
          duration_min?: number | null
          fee?: number | null
          id?: string
          kind?: string
          mission_date?: string
          notes?: string | null
          origin_label: string
          origin_lat?: number | null
          origin_lng?: number | null
          route_geometry?: Json | null
          sms_sent_at?: string | null
          status?: string
          vehicle_id?: string | null
          vehicle_label?: string | null
        }
        Update: {
          arrival_time?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          departure_time?: string
          destination_label?: string
          destination_lat?: number | null
          destination_lng?: number | null
          distance_km?: number | null
          driver_id?: string
          driver_name?: string
          driver_phone?: string | null
          duration_min?: number | null
          fee?: number | null
          id?: string
          kind?: string
          mission_date?: string
          notes?: string | null
          origin_label?: string
          origin_lat?: number | null
          origin_lng?: number | null
          route_geometry?: Json | null
          sms_sent_at?: string | null
          status?: string
          vehicle_id?: string | null
          vehicle_label?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "missions_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "missions_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_statements: {
        Row: {
          created_at: string
          deleted_at: string | null
          driver_id: string
          id: string
          month: string
          payload: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          driver_id: string
          id?: string
          month: string
          payload: NonNullable<Json>
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          driver_id?: string
          id?: string
          month?: string
          payload?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "payroll_statements_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          deleted_at: string | null
          full_name: string
          id: string
          is_active: boolean
          personnel_id: string | null
          phone: string | null
          updated_at: string
          username: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          deleted_at?: string | null
          full_name: string
          id: string
          is_active?: boolean
          personnel_id?: string | null
          phone?: string | null
          updated_at?: string
          username: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          deleted_at?: string | null
          full_name?: string
          id?: string
          is_active?: boolean
          personnel_id?: string | null
          phone?: string | null
          updated_at?: string
          username?: string
        }
        Relationships: []
      }
      rewards_penalties: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          kind: string
          occurred_on: string
          person_id: string
          person_name: string
          person_role: Database["public"]["Enums"]["app_role"]
          reason: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          kind: string
          occurred_on?: string
          person_id: string
          person_name?: string
          person_role?: Database["public"]["Enums"]["app_role"]
          reason: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          kind?: string
          occurred_on?: string
          person_id?: string
          person_name?: string
          person_role?: Database["public"]["Enums"]["app_role"]
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "rewards_penalties_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ride_restrictions: {
        Row: {
          created_at: string
          deleted_at: string | null
          driver_id: string
          employee_id: string
          id: string
          note: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          driver_id: string
          employee_id: string
          id?: string
          note?: string | null
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          driver_id?: string
          employee_id?: string
          id?: string
          note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ride_restrictions_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ride_restrictions_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      sms_outbox: {
        Row: {
          body: string
          created_at: string
          deleted_at: string | null
          error: string | null
          id: string
          mission_id: string | null
          recipient_name: string | null
          recipient_phone: string
          sent_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          deleted_at?: string | null
          error?: string | null
          id?: string
          mission_id?: string | null
          recipient_name?: string | null
          recipient_phone: string
          sent_at?: string | null
          status?: string
        }
        Update: {
          body?: string
          created_at?: string
          deleted_at?: string | null
          error?: string | null
          id?: string
          mission_id?: string | null
          recipient_name?: string | null
          recipient_phone?: string
          sent_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "sms_outbox_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "missions"
            referencedColumns: ["id"]
          },
        ]
      }
      standby_records: {
        Row: {
          created_at: string
          created_by: string
          deleted_at: string | null
          driver_id: string
          driver_name: string
          duty_date: string
          fee: number | null
          finalizes_at: string
          id: string
          notes: string | null
          vehicle_label: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          deleted_at?: string | null
          driver_id: string
          driver_name: string
          duty_date: string
          fee?: number | null
          finalizes_at?: string
          id?: string
          notes?: string | null
          vehicle_label?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          driver_id?: string
          driver_name?: string
          duty_date?: string
          fee?: number | null
          finalizes_at?: string
          id?: string
          notes?: string | null
          vehicle_label?: string | null
        }
        Relationships: []
      }
      travel_people: {
        Row: {
          created_at: string
          deleted_at: string | null
          full_name: string
          id: string
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          full_name: string
          id?: string
          phone?: string | null
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          full_name?: string
          id?: string
          phone?: string | null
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
      vehicles: {
        Row: {
          capacity: number
          color: string | null
          created_at: string
          deleted_at: string | null
          id: string
          is_active: boolean
          model: string
          notes: string | null
          plate_number: string
        }
        ComputedFields: never
        Insert: {
          capacity?: number
          color?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_active?: boolean
          model: string
          notes?: string | null
          plate_number: string
        }
        Update: {
          capacity?: number
          color?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_active?: boolean
          model?: string
          notes?: string | null
          plate_number?: string
        }
        Relationships: []
      }
    }
    Views: {
      driver_document_alerts: {
        Row: {
          created_at: string | null
          document_number: string | null
          document_type: string | null
          driver_id: string | null
          driver_name: string | null
          expires_on: string | null
          id: string | null
          notes: string | null
          warning_days: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "driver_documents_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["id"]
          },
        ]
      }
      mission_driver_folders: {
        Row: {
          driver_id: string | null
          driver_name: string | null
          total: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "missions_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["id"]
          },
        ]
      }
      standby_driver_folders: {
        Row: {
          driver_id: string | null
          driver_name: string | null
          total: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      admin_exists: { Args: Record<PropertyKey, never>; Returns: boolean }
      complete_initial_admin: {
        Args: { _full_name: string; _user_id: string; _username: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_mission_driver: {
        Args: { _mission_id: string; _user_id: string }
        Returns: boolean
      }
      is_mission_passenger: {
        Args: { _mission_id: string; _user_id: string }
        Returns: boolean
      }
      request_record_deletion: {
        Args: { _entity: string; _id: string }
        Returns: {
          actor_id: string
          created_at: string
          deadline: string
          entity: string
          id: string
          previous_active: boolean | null
          record_id: string
          restored_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "deletion_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      restore_record_deletion: { Args: { _request: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "driver" | "employee"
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
      app_role: ["admin", "driver", "employee"],
    },
  },
} as const
