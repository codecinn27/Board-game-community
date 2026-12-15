
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "admin_actions": {
                  Row: {
                    "action": string,"admin_id": string | null,"created_at": string,"details": NonNullable<Json>,"id": number,"target_id": string,"target_table": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"admin_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"id"?: never,"target_id": string,"target_table": string
                  }
                  Update: {
                    "action"?: string,"admin_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"id"?: never,"target_id"?: string,"target_table"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "admin_actions_admin_id_fkey"
      columns: ["admin_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"comments": {
                  Row: {
                    "body": string,"created_at": string,"game_id": number,"id": number,"member_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"game_id": number,"id"?: never,"member_id"?: string,"updated_at"?: string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"game_id"?: number,"id"?: never,"member_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "comments_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "game_stats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "games"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"community_settings": {
                  Row: {
                    "id": boolean,"invite_code": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: boolean,"invite_code"?: string | null
                  }
                  Update: {
                    "id"?: boolean,"invite_code"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"cover_trash": {
                  Row: {
                    "game_id": number | null,"id": number,"path": string,"trashed_at": string,"trashed_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "game_id"?: number | null,"id"?: never,"path": string,"trashed_at"?: string,"trashed_by"?: string | null
                  }
                  Update: {
                    "game_id"?: number | null,"id"?: never,"path"?: string,"trashed_at"?: string,"trashed_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "cover_trash_trashed_by_fkey"
      columns: ["trashed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"email_sends": {
                  Row: {
                    "id": number,"kind": string,"sent_at": string,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: never,"kind": string,"sent_at"?: string,"status"?: string,"user_id": string
                  }
                  Update: {
                    "id"?: never,"kind"?: string,"sent_at"?: string,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"feels": {
                  Row: {
                    "id": number,"name_en": string,"name_zh": string,"position": number,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: never,"name_en": string,"name_zh": string,"position": number,"slug": string
                  }
                  Update: {
                    "id"?: never,"name_en"?: string,"name_zh"?: string,"position"?: number,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"game_batch_submissions": {
                  Row: {
                    "created_at": string,"email": string,"game_id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"game_id": number
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"game_id"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "game_batch_submissions_game_id_fkey"
      columns: ["game_id"]
isOneToOne: true
      referencedRelation: "game_stats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_batch_submissions_game_id_fkey"
      columns: ["game_id"]
isOneToOne: true
      referencedRelation: "games"
      referencedColumns: ["id"]
    }
                  ]
                },"game_edits": {
                  Row: {
                    "after": NonNullable<Json>,"before": NonNullable<Json>,"changed": (string)[],"edited_at": string,"edited_by": string | null,"game_id": number,"game_name": string,"id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "after": NonNullable<Json>,"before": NonNullable<Json>,"changed": (string)[],"edited_at"?: string,"edited_by"?: string | null,"game_id": number,"game_name": string,"id"?: never
                  }
                  Update: {
                    "after"?: NonNullable<Json>,"before"?: NonNullable<Json>,"changed"?: (string)[],"edited_at"?: string,"edited_by"?: string | null,"game_id"?: number,"game_name"?: string,"id"?: never
                  }
                  Relationships: [
                    {
      foreignKeyName: "game_edits_edited_by_fkey"
      columns: ["edited_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"game_feels": {
                  Row: {
                    "feel_id": number,"game_id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "feel_id": number,"game_id": number
                  }
                  Update: {
                    "feel_id"?: number,"game_id"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "game_feels_feel_id_fkey"
      columns: ["feel_id"]
isOneToOne: false
      referencedRelation: "feels"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_feels_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "game_stats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_feels_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "games"
      referencedColumns: ["id"]
    }
                  ]
                },"game_mechanics": {
                  Row: {
                    "game_id": number,"mechanic_id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "game_id": number,"mechanic_id": number
                  }
                  Update: {
                    "game_id"?: number,"mechanic_id"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "game_mechanics_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "game_stats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_mechanics_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "games"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_mechanics_mechanic_id_fkey"
      columns: ["mechanic_id"]
isOneToOne: false
      referencedRelation: "mechanics"
      referencedColumns: ["id"]
    }
                  ]
                },"game_owners": {
                  Row: {
                    "created_at": string,"game_id": number,"member_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"game_id": number,"member_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"game_id"?: number,"member_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "game_owners_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "game_stats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_owners_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "games"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_owners_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"game_themes": {
                  Row: {
                    "game_id": number,"theme_id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "game_id": number,"theme_id": number
                  }
                  Update: {
                    "game_id"?: number,"theme_id"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "game_themes_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "game_stats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_themes_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "games"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_themes_theme_id_fkey"
      columns: ["theme_id"]
isOneToOne: false
      referencedRelation: "themes"
      referencedColumns: ["id"]
    }
                  ]
                },"games": {
                  Row: {
                    "added_by": string | null,"added_via": Database["public"]['Enums']["game_added_via"],"bgg_id": number | null,"bgg_rank": number | null,"cover_path": string | null,"cover_tint": string | null,"created_at": string,"description": string | null,"description_zh": string | null,"id": number,"name": string,"name_normalized": string | null,"name_zh": string | null,"name_zh_normalized": string | null,"play_time_max": number | null,"play_time_min": number | null,"players_max": number | null,"players_min": number | null,"reviewed_at": string | null,"reviewed_by": string | null,"source_id": string | null,"source_kind": Database["public"]['Enums']["game_source_kind"],"source_provider": string | null,"source_url": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_by"?: string | null,"added_via"?: Database["public"]['Enums']["game_added_via"],"bgg_id"?: number | null,"bgg_rank"?: number | null,"cover_path"?: string | null,"cover_tint"?: string | null,"created_at"?: string,"description"?: string | null,"description_zh"?: string | null,"id"?: never,"name": string,"name_normalized"?: never,"name_zh"?: string | null,"name_zh_normalized"?: never,"play_time_max"?: number | null,"play_time_min"?: number | null,"players_max"?: number | null,"players_min"?: number | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"source_id"?: string | null,"source_kind"?: Database["public"]['Enums']["game_source_kind"],"source_provider"?: string | null,"source_url"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "added_by"?: string | null,"added_via"?: Database["public"]['Enums']["game_added_via"],"bgg_id"?: number | null,"bgg_rank"?: number | null,"cover_path"?: string | null,"cover_tint"?: string | null,"created_at"?: string,"description"?: string | null,"description_zh"?: string | null,"id"?: never,"name"?: string,"name_normalized"?: never,"name_zh"?: string | null,"name_zh_normalized"?: never,"play_time_max"?: number | null,"play_time_min"?: number | null,"players_max"?: number | null,"players_min"?: number | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"source_id"?: string | null,"source_kind"?: Database["public"]['Enums']["game_source_kind"],"source_provider"?: string | null,"source_url"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "games_added_by_fkey"
      columns: ["added_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "games_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"mechanics": {
                  Row: {
                    "description_en": string | null,"description_zh": string | null,"id": number,"name_en": string,"name_zh": string,"position": number,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "description_en"?: string | null,"description_zh"?: string | null,"id"?: never,"name_en": string,"name_zh": string,"position": number,"slug": string
                  }
                  Update: {
                    "description_en"?: string | null,"description_zh"?: string | null,"id"?: never,"name_en"?: string,"name_zh"?: string,"position"?: number,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "avatar_path": string | null,"created_at": string,"display_name": string,"id": string,"location_country": string | null,"location_state": string | null,"role": Database["public"]['Enums']["member_role"],"status": Database["public"]['Enums']["member_status"],"username": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_path"?: string | null,"created_at"?: string,"display_name": string,"id": string,"location_country"?: string | null,"location_state"?: string | null,"role"?: Database["public"]['Enums']["member_role"],"status"?: Database["public"]['Enums']["member_status"],"username": string
                  }
                  Update: {
                    "avatar_path"?: string | null,"created_at"?: string,"display_name"?: string,"id"?: string,"location_country"?: string | null,"location_state"?: string | null,"role"?: Database["public"]['Enums']["member_role"],"status"?: Database["public"]['Enums']["member_status"],"username"?: string
                  }
                  Relationships: [
                    
                  ]
                },"ratings": {
                  Row: {
                    "best_players": number,"comment": string | null,"created_at": string,"entertainment": number,"game_id": number,"id": number,"luck": number,"member_id": string,"recommendation": number,"strategy": number,"time_to_learn": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "best_players": number,"comment"?: string | null,"created_at"?: string,"entertainment": number,"game_id": number,"id"?: never,"luck": number,"member_id"?: string,"recommendation": number,"strategy": number,"time_to_learn": number,"updated_at"?: string
                  }
                  Update: {
                    "best_players"?: number,"comment"?: string | null,"created_at"?: string,"entertainment"?: number,"game_id"?: number,"id"?: never,"luck"?: number,"member_id"?: string,"recommendation"?: number,"strategy"?: number,"time_to_learn"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ratings_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "game_stats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ratings_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "games"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ratings_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"themes": {
                  Row: {
                    "id": number,"name_en": string,"name_zh": string,"position": number,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: never,"name_en": string,"name_zh": string,"position": number,"slug": string
                  }
                  Update: {
                    "id"?: never,"name_en"?: string,"name_zh"?: string,"position"?: number,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"top_picks": {
                  Row: {
                    "game_id": number,"member_id": string,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "game_id": number,"member_id"?: string,"position": number
                  }
                  Update: {
                    "game_id"?: number,"member_id"?: string,"position"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "top_picks_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "game_stats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "top_picks_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "games"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "top_picks_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"wishlist_entries": {
                  Row: {
                    "created_at": string,"game_id": number,"member_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"game_id": number,"member_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"game_id"?: number,"member_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "wishlist_entries_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "game_stats"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "wishlist_entries_game_id_fkey"
      columns: ["game_id"]
isOneToOne: false
      referencedRelation: "games"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "wishlist_entries_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "game_stats": {
                  Row: {
                    "added_by": string | null,"added_via": Database["public"]['Enums']["game_added_via"] | null,"avg_entertainment": number | null,"avg_luck": number | null,"avg_recommendation": number | null,"avg_strategy": number | null,"avg_time_to_learn": number | null,"best_players_mode": number | null,"bgg_id": number | null,"bgg_rank": number | null,"cover_path": string | null,"cover_tint": string | null,"created_at": string | null,"description": string | null,"description_zh": string | null,"id": number | null,"name": string | null,"name_normalized": string | null,"name_zh": string | null,"name_zh_normalized": string | null,"owner_count": number | null,"play_time_max": number | null,"play_time_min": number | null,"players_max": number | null,"players_min": number | null,"rating_count": number | null,"reviewed_at": string | null,"reviewed_by": string | null,"source_id": string | null,"source_kind": Database["public"]['Enums']["game_source_kind"] | null,"source_provider": string | null,"source_url": string | null,"updated_at": string | null,"wishlist_count": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "games_added_by_fkey"
      columns: ["added_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "games_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "add_game":
{ Args: { "p_description": string,"p_feels"?: (string)[],"p_mechanics"?: (string)[],"p_name": string,"p_play_time_max": number,"p_play_time_min": number,"p_players_max": number,"p_players_min": number,"p_themes"?: (string)[] }; Returns: number
                           },
"admin_set_member_status":
{ Args: { "new_status": Database["public"]['Enums']["member_status"],"target": string }; Returns: undefined
                           },
"admin_update_game":
{ Args: { "p_cover_path": string,"p_cover_tint": string,"p_description": string,"p_description_zh": string,"p_feel_ids": (number)[],"p_game_id": number,"p_mark_reviewed": boolean,"p_mechanic_ids": (number)[],"p_name": string,"p_name_zh": string,"p_owner_ids": (string)[],"p_play_time_max": number,"p_play_time_min": number,"p_players_max": number,"p_players_min": number,"p_theme_ids": (number)[] }; Returns: string
                           },
"batch_add_game":
{ Args: { "p_bgg_id"?: number,"p_bgg_rank"?: number,"p_cover_path": string,"p_cover_tint": string,"p_description": string,"p_description_zh": string,"p_dry_run": boolean,"p_email": string,"p_feels": (string)[],"p_mechanics": (string)[],"p_member_id": string,"p_name": string,"p_name_zh": string,"p_play_time_max": number,"p_play_time_min": number,"p_players_max": number,"p_players_min": number,"p_themes": (string)[] }; Returns: Json
                           },
"batch_update_game":
{ Args: { "p_cover_path": string,"p_cover_tint": string,"p_dry_run": boolean,"p_fields": Json,"p_game_id": number }; Returns: Json
                           },
"batch_member":
{ Args: { "p_email": string }; Returns: string
                           },
"claim_email_slot":
{ Args: { "p_cap": number,"p_kind": string,"p_user_id": string }; Returns: string
                           },
"get_invite_code":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"list_members":
{ Args: { "page_offset": number,"search": string }; Returns: {
              "created_at": string,"display_name": string,"email": string,"id": string,"role": Database["public"]['Enums']["member_role"],"status": Database["public"]['Enums']["member_status"],"total": number
            }[]
                           },
"save_top_picks":
{ Args: { "game_ids": (number)[] }; Returns: undefined
                           },
"search_games":
{ Args: { "q": string }; Returns: {
              "cover_path": string,"cover_tint": string,"exact": boolean,"exact_zh": boolean,"id": number,"mine": boolean,"name": string,"name_zh": string,"owner_names": (string)[]
            }[]
                           },
"set_game_reviewed":
{ Args: { "p_game_id": number,"p_reviewed": boolean }; Returns: string
                           },
"set_invite_code":
{ Args: { "new_code": string }; Returns: undefined
                           },
"set_member_role":
{ Args: { "new_role": Database["public"]['Enums']["member_role"],"target": string }; Returns: undefined
                           }
          }
          Enums: {
            "game_added_via": "app"|"batch","game_source_kind": "manual"|"lookup"|"link","member_role": "member"|"admin"|"super_admin","member_status": "active"|"disabled"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "game_added_via": ["app", "batch"],"game_source_kind": ["manual", "lookup", "link"],"member_role": ["member", "admin", "super_admin"],"member_status": ["active", "disabled"]
          }
        }
} as const
