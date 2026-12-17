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
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      approvals: {
        Row: {
          approver_id: string
          comments: string | null
          created_at: string
          id: string
          level: string
          status: string
          task_id: string
        }
        ComputedFields: never
        Insert: {
          approver_id: string
          comments?: string | null
          created_at?: string
          id?: string
          level: string
          status?: string
          task_id: string
        }
        Update: {
          approver_id?: string
          comments?: string | null
          created_at?: string
          id?: string
          level?: string
          status?: string
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "approvals_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_assignees: {
        Row: {
          automation_id: string
          created_at: string
          user_id: string
          xp: number
        }
        ComputedFields: never
        Insert: {
          automation_id: string
          created_at?: string
          user_id: string
          xp?: number
        }
        Update: {
          automation_id?: string
          created_at?: string
          user_id?: string
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "automation_assignees_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "automations"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_attachments: {
        Row: {
          automation_id: string
          created_at: string
          file_name: string
          file_path: string
          file_size: number
          id: string
          mime_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          automation_id: string
          created_at?: string
          file_name: string
          file_path: string
          file_size: number
          id?: string
          mime_type: string
          user_id: string
        }
        Update: {
          automation_id?: string
          created_at?: string
          file_name?: string
          file_path?: string
          file_size?: number
          id?: string
          mime_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_attachments_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "automations"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_blockers: {
        Row: {
          automation_id: string
          blocker_type: string
          created_at: string
          created_by: string
          description: string | null
          id: string
          impact_on_deadline: string | null
          pending_since: string | null
          resolved_at: string | null
          responsible_id: string | null
        }
        ComputedFields: never
        Insert: {
          automation_id: string
          blocker_type: string
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          impact_on_deadline?: string | null
          pending_since?: string | null
          resolved_at?: string | null
          responsible_id?: string | null
        }
        Update: {
          automation_id?: string
          blocker_type?: string
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          impact_on_deadline?: string | null
          pending_since?: string | null
          resolved_at?: string | null
          responsible_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "automation_blockers_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "automations"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_change_acks: {
        Row: {
          acknowledged_at: string
          event_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string
          event_id: string
          user_id: string
        }
        Update: {
          acknowledged_at?: string
          event_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_change_acks_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "automation_events"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_comments: {
        Row: {
          automation_id: string
          content: string
          created_at: string
          id: string
          images: string[]
          mentions: string[] | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          automation_id: string
          content: string
          created_at?: string
          id?: string
          images?: string[]
          mentions?: string[] | null
          user_id: string
        }
        Update: {
          automation_id?: string
          content?: string
          created_at?: string
          id?: string
          images?: string[]
          mentions?: string[] | null
          user_id?: string
        }
        Relationships: []
      }
      automation_dependencies: {
        Row: {
          automation_id: string
          created_at: string
          created_by: string
          depends_on_automation_id: string
          id: string
          line_color: string | null
          relation_type: string
        }
        ComputedFields: never
        Insert: {
          automation_id: string
          created_at?: string
          created_by: string
          depends_on_automation_id: string
          id?: string
          line_color?: string | null
          relation_type?: string
        }
        Update: {
          automation_id?: string
          created_at?: string
          created_by?: string
          depends_on_automation_id?: string
          id?: string
          line_color?: string | null
          relation_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_dependencies_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "automations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_dependencies_depends_on_automation_id_fkey"
            columns: ["depends_on_automation_id"]
            isOneToOne: false
            referencedRelation: "automations"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_events: {
        Row: {
          automation_id: string
          created_at: string
          description: string | null
          event_type: string
          id: string
          metadata: Json | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          automation_id: string
          created_at?: string
          description?: string | null
          event_type: string
          id?: string
          metadata?: Json | null
          user_id: string
        }
        Update: {
          automation_id?: string
          created_at?: string
          description?: string | null
          event_type?: string
          id?: string
          metadata?: Json | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_events_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "automations"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_motivos: {
        Row: {
          automation_id: string
          content: string
          created_at: string
          id: string
          images: string[]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          automation_id: string
          content: string
          created_at?: string
          id?: string
          images?: string[]
          user_id: string
        }
        Update: {
          automation_id?: string
          content?: string
          created_at?: string
          id?: string
          images?: string[]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_motivos_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "automations"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_requesters: {
        Row: {
          created_at: string
          granted_by: string | null
          sector: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          granted_by?: string | null
          sector: string
          user_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string | null
          sector?: string
          user_id?: string
        }
        Relationships: []
      }
      automation_rules: {
        Row: {
          action_type: string
          action_value: string | null
          created_at: string
          created_by: string
          enabled: boolean
          id: string
          name: string
          trigger_field: string
          trigger_value: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          action_value?: string | null
          created_at?: string
          created_by: string
          enabled?: boolean
          id?: string
          name: string
          trigger_field: string
          trigger_value: string
        }
        Update: {
          action_type?: string
          action_value?: string | null
          created_at?: string
          created_by?: string
          enabled?: boolean
          id?: string
          name?: string
          trigger_field?: string
          trigger_value?: string
        }
        Relationships: []
      }
      automation_scope_items: {
        Row: {
          automation_id: string
          concluded: boolean
          created_at: string
          created_by: string
          description: string
          id: string
        }
        ComputedFields: never
        Insert: {
          automation_id: string
          concluded?: boolean
          created_at?: string
          created_by: string
          description: string
          id?: string
        }
        Update: {
          automation_id?: string
          concluded?: boolean
          created_at?: string
          created_by?: string
          description?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_scope_items_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "automations"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_subtasks: {
        Row: {
          assigned_to: string | null
          automation_id: string
          completed: boolean | null
          completed_at: string | null
          completed_by: string | null
          created_at: string
          deadline: string | null
          description: string | null
          id: string
          item_escopo_id: string | null
          notes: string | null
          sort_order: number | null
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          automation_id: string
          completed?: boolean | null
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          deadline?: string | null
          description?: string | null
          id?: string
          item_escopo_id?: string | null
          notes?: string | null
          sort_order?: number | null
          status?: string
          title: string
        }
        Update: {
          assigned_to?: string | null
          automation_id?: string
          completed?: boolean | null
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          deadline?: string | null
          description?: string | null
          id?: string
          item_escopo_id?: string | null
          notes?: string | null
          sort_order?: number | null
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_subtasks_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "automations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_subtasks_item_escopo_id_fkey"
            columns: ["item_escopo_id"]
            isOneToOne: false
            referencedRelation: "automation_scope_items"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_time_logs: {
        Row: {
          automation_id: string
          created_at: string
          description: string | null
          duration_minutes: number | null
          ended_at: string | null
          id: string
          started_at: string
          subtask_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          automation_id: string
          created_at?: string
          description?: string | null
          duration_minutes?: number | null
          ended_at?: string | null
          id?: string
          started_at?: string
          subtask_id?: string | null
          user_id: string
        }
        Update: {
          automation_id?: string
          created_at?: string
          description?: string | null
          duration_minutes?: number | null
          ended_at?: string | null
          id?: string
          started_at?: string
          subtask_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_time_logs_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "automations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_time_logs_subtask_id_fkey"
            columns: ["subtask_id"]
            isOneToOne: false
            referencedRelation: "automation_subtasks"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_trail_unlocks: {
        Row: {
          level: number
          unlocked_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          level: number
          unlocked_at?: string
          user_id: string
        }
        Update: {
          level?: number
          unlocked_at?: string
          user_id?: string
        }
        Relationships: []
      }
      automations: {
        Row: {
          assigned_to: string | null
          automation_type: string | null
          completed_at: string | null
          complexity: string | null
          created_at: string
          created_by: string
          deploy_status: string | null
          deployed_at: string | null
          description: string | null
          documentation_done: boolean | null
          environment: string | null
          estimated_deadline: string | null
          estimated_hours: number | null
          final_deadline: string | null
          id: string
          language_tool: string | null
          motivo: string | null
          needs_credentials: boolean | null
          needs_external_integration: boolean | null
          objective: string | null
          priority: string
          process_impact: string | null
          progress_percent: number | null
          request_kind: string | null
          requester: string | null
          requester_department: string | null
          requester_id: string | null
          risk_level: string | null
          sector: string
          spent_hours: number | null
          started_at: string | null
          status: string
          system_process: string | null
          title: string
          updated_at: string
          xp_bonus_awarded: number | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          automation_type?: string | null
          completed_at?: string | null
          complexity?: string | null
          created_at?: string
          created_by: string
          deploy_status?: string | null
          deployed_at?: string | null
          description?: string | null
          documentation_done?: boolean | null
          environment?: string | null
          estimated_deadline?: string | null
          estimated_hours?: number | null
          final_deadline?: string | null
          id?: string
          language_tool?: string | null
          motivo?: string | null
          needs_credentials?: boolean | null
          needs_external_integration?: boolean | null
          objective?: string | null
          priority?: string
          process_impact?: string | null
          progress_percent?: number | null
          request_kind?: string | null
          requester?: string | null
          requester_department?: string | null
          requester_id?: string | null
          risk_level?: string | null
          sector: string
          spent_hours?: number | null
          started_at?: string | null
          status?: string
          system_process?: string | null
          title: string
          updated_at?: string
          xp_bonus_awarded?: number | null
        }
        Update: {
          assigned_to?: string | null
          automation_type?: string | null
          completed_at?: string | null
          complexity?: string | null
          created_at?: string
          created_by?: string
          deploy_status?: string | null
          deployed_at?: string | null
          description?: string | null
          documentation_done?: boolean | null
          environment?: string | null
          estimated_deadline?: string | null
          estimated_hours?: number | null
          final_deadline?: string | null
          id?: string
          language_tool?: string | null
          motivo?: string | null
          needs_credentials?: boolean | null
          needs_external_integration?: boolean | null
          objective?: string | null
          priority?: string
          process_impact?: string | null
          progress_percent?: number | null
          request_kind?: string | null
          requester?: string | null
          requester_department?: string | null
          requester_id?: string | null
          risk_level?: string | null
          sector?: string
          spent_hours?: number | null
          started_at?: string | null
          status?: string
          system_process?: string | null
          title?: string
          updated_at?: string
          xp_bonus_awarded?: number | null
        }
        Relationships: []
      }
      chat_conversations: {
        Row: {
          created_at: string
          created_by: string
          id: string
          is_group: boolean
          last_message_at: string
          name: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          is_group?: boolean
          last_message_at?: string
          name?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          is_group?: boolean
          last_message_at?: string
          name?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          mentioned_sm_task_ids: string[]
          mentioned_task_ids: string[]
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          mentioned_sm_task_ids?: string[]
          mentioned_task_ids?: string[]
          sender_id: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          mentioned_sm_task_ids?: string[]
          mentioned_task_ids?: string[]
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "chat_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_participants: {
        Row: {
          conversation_id: string
          created_at: string
          last_read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          created_at?: string
          last_read_at?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          last_read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_participants_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "chat_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          content: string
          created_at: string
          id: string
          mentions: string[] | null
          task_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          mentions?: string[] | null
          task_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          mentions?: string[] | null
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comments_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      dependency_map_positions: {
        Row: {
          id: string
          node_id: string
          node_type: string
          position_x: number
          position_y: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          node_id: string
          node_type: string
          position_x?: number
          position_y?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: string
          node_id?: string
          node_type?: string
          position_x?: number
          position_y?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      eval_audit: {
        Row: {
          action: string
          actor: string | null
          at: string
          details: NonNullable<Json>
          id: number
        }
        ComputedFields: never
        Insert: {
          action: string
          actor?: string | null
          at?: string
          details?: NonNullable<Json>
          id?: number
        }
        Update: {
          action?: string
          actor?: string | null
          at?: string
          details?: NonNullable<Json>
          id?: number
        }
        Relationships: []
      }
      eval_cycle_participants: {
        Row: {
          cycle_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cycle_id: string
          user_id: string
        }
        Update: {
          cycle_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "eval_cycle_participants_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "eval_cycles"
            referencedColumns: ["id"]
          },
        ]
      }
      eval_cycles: {
        Row: {
          closed_at: string | null
          created_at: string
          ends_on: string
          id: string
          starts_on: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          created_at?: string
          ends_on: string
          id?: string
          starts_on: string
          status?: string
          title: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          ends_on?: string
          id?: string
          starts_on?: string
          status?: string
          title?: string
        }
        Relationships: []
      }
      eval_results: {
        Row: {
          attribute: string
          avg_score: number | null
          computed_at: string
          cycle_id: string
          evaluated_id: string
          score100: number | null
          valid_count: number
        }
        ComputedFields: never
        Insert: {
          attribute: string
          avg_score?: number | null
          computed_at?: string
          cycle_id: string
          evaluated_id: string
          score100?: number | null
          valid_count?: number
        }
        Update: {
          attribute?: string
          avg_score?: number | null
          computed_at?: string
          cycle_id?: string
          evaluated_id?: string
          score100?: number | null
          valid_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "eval_results_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "eval_cycles"
            referencedColumns: ["id"]
          },
        ]
      }
      eval_scores: {
        Row: {
          attribute: string
          cycle_id: string
          evaluated_id: string
          evaluator_id: string
          score: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attribute: string
          cycle_id: string
          evaluated_id: string
          evaluator_id: string
          score: number
          updated_at?: string
        }
        Update: {
          attribute?: string
          cycle_id?: string
          evaluated_id?: string
          evaluator_id?: string
          score?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "eval_scores_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "eval_cycles"
            referencedColumns: ["id"]
          },
        ]
      }
      gamification_snapshots: {
        Row: {
          data: NonNullable<Json>
          id: number
          taken_at: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          id?: number
          taken_at?: string
        }
        Update: {
          data?: NonNullable<Json>
          id?: number
          taken_at?: string
        }
        Relationships: []
      }
      gamification_stats_cache: {
        Row: {
          computed_at: string
          data: NonNullable<Json>
          id: number
        }
        ComputedFields: never
        Insert: {
          computed_at: string
          data: NonNullable<Json>
          id?: number
        }
        Update: {
          computed_at?: string
          data?: NonNullable<Json>
          id?: number
        }
        Relationships: []
      }
      hippocampus_notes: {
        Row: {
          content: string
          created_at: string
          id: string
          is_archived: boolean
          is_pinned: boolean
          is_sensitive: boolean
          reminder_at: string | null
          reminder_repeat: string | null
          reminder_seen: boolean
          tags: string[]
          title: string | null
          type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          id?: string
          is_archived?: boolean
          is_pinned?: boolean
          is_sensitive?: boolean
          reminder_at?: string | null
          reminder_repeat?: string | null
          reminder_seen?: boolean
          tags?: string[]
          title?: string | null
          type?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          is_archived?: boolean
          is_pinned?: boolean
          is_sensitive?: boolean
          reminder_at?: string | null
          reminder_repeat?: string | null
          reminder_seen?: boolean
          tags?: string[]
          title?: string | null
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      hippocampus_tutorials: {
        Row: {
          body: string
          created_at: string
          created_by: string | null
          id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          created_by?: string | null
          id?: string
          title: string
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string | null
          id?: string
          title?: string
        }
        Relationships: []
      }
      hippocampus_vault_config: {
        Row: {
          id: boolean
          key_hash: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          key_hash: string
          updated_at?: string
        }
        Update: {
          id?: boolean
          key_hash?: string
          updated_at?: string
        }
        Relationships: []
      }
      hippocampus_vault_items: {
        Row: {
          content: string
          created_at: string
          created_by: string | null
          id: string
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          created_by?: string | null
          id?: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string | null
          id?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      inventory_adm_ti: {
        Row: {
          ativo: string
          categoria: string
          colaborador: string
          created_at: string
          created_by: string | null
          departamento: string
          descricao: string
          historico: string
          id: string
          observacao: string
          patrimonio: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: string
          categoria?: string
          colaborador?: string
          created_at?: string
          created_by?: string | null
          departamento?: string
          descricao?: string
          historico?: string
          id: string
          observacao?: string
          patrimonio?: string
          status?: string
          updated_at?: string
        }
        Update: {
          ativo?: string
          categoria?: string
          colaborador?: string
          created_at?: string
          created_by?: string | null
          departamento?: string
          descricao?: string
          historico?: string
          id?: string
          observacao?: string
          patrimonio?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      inventory_assets: {
        Row: {
          acquired_at: string | null
          assigned_to: string | null
          collaborator_id: string | null
          created_at: string
          department: string | null
          unit: string
          id: string
          invoice_number: string | null
          item_id: string
          location_id: string | null
          notes: string | null
          patrimony_number: string | null
          serial_number: string | null
          status: string
          supplier: string | null
          updated_at: string
          value: number
        }
        ComputedFields: never
        Insert: {
          acquired_at?: string | null
          assigned_to?: string | null
          collaborator_id?: string | null
          created_at?: string
          department?: string | null
          unit?: string
          id?: string
          invoice_number?: string | null
          item_id: string
          location_id?: string | null
          notes?: string | null
          patrimony_number?: string | null
          serial_number?: string | null
          status?: string
          supplier?: string | null
          updated_at?: string
          value?: number
        }
        Update: {
          acquired_at?: string | null
          assigned_to?: string | null
          collaborator_id?: string | null
          created_at?: string
          department?: string | null
          unit?: string
          id?: string
          invoice_number?: string | null
          item_id?: string
          location_id?: string | null
          notes?: string | null
          patrimony_number?: string | null
          serial_number?: string | null
          status?: string
          supplier?: string | null
          updated_at?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "inventory_assets_collaborator_id_fkey"
            columns: ["collaborator_id"]
            isOneToOne: false
            referencedRelation: "inventory_collaborators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_assets_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_assets_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_categories: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      inventory_collaborators: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          department: string
          email: string | null
          full_name: string
          id: string
          job_title: string | null
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          department: string
          email?: string | null
          full_name: string
          id?: string
          job_title?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          department?: string
          email?: string | null
          full_name?: string
          id?: string
          job_title?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      inventory_container: {
        Row: {
          counts: NonNullable<Json>
          created_at: string
          id: string
          performed_by: string | null
          performed_by_email: string | null
          snapshot: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          counts?: NonNullable<Json>
          created_at?: string
          id?: string
          performed_by?: string | null
          performed_by_email?: string | null
          snapshot?: NonNullable<Json>
        }
        Update: {
          counts?: NonNullable<Json>
          created_at?: string
          id?: string
          performed_by?: string | null
          performed_by_email?: string | null
          snapshot?: NonNullable<Json>
        }
        Relationships: []
      }
      inventory_damage_history: {
        Row: {
          collaborator_id: string | null
          created_at: string
          created_by: string | null
          department: string | null
          id: string
          item_id: string | null
          item_name: string
          month: number
          notes: string | null
          quantity: number
          reason: string | null
          year: number
        }
        ComputedFields: never
        Insert: {
          collaborator_id?: string | null
          created_at?: string
          created_by?: string | null
          department?: string | null
          id?: string
          item_id?: string | null
          item_name: string
          month: number
          notes?: string | null
          quantity?: number
          reason?: string | null
          year: number
        }
        Update: {
          collaborator_id?: string | null
          created_at?: string
          created_by?: string | null
          department?: string | null
          id?: string
          item_id?: string | null
          item_name?: string
          month?: number
          notes?: string | null
          quantity?: number
          reason?: string | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "inventory_damage_history_collaborator_id_fkey"
            columns: ["collaborator_id"]
            isOneToOne: false
            referencedRelation: "inventory_collaborators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_damage_history_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_departments: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      inventory_items: {
        Row: {
          brand: string | null
          category_id: string | null
          created_at: string
          created_by: string | null
          damaged_quantity: number
          description: string | null
          discarded_quantity: number
          id: string
          ideal_stock: number
          in_use_quantity: number
          last_upgrade_at: string | null
          location_id: string | null
          min_stock: number
          model: string | null
          name: string
          notes: string | null
          quantity: number
          responsible_collaborator_id: string | null
          responsible_id: string | null
          sku: string | null
          status: string
          subcategory: string | null
          tracked_individually: boolean
          unit_price: number
          updated_at: string
          upgrade_count: number
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          damaged_quantity?: number
          description?: string | null
          discarded_quantity?: number
          id?: string
          ideal_stock?: number
          in_use_quantity?: number
          last_upgrade_at?: string | null
          location_id?: string | null
          min_stock?: number
          model?: string | null
          name: string
          notes?: string | null
          quantity?: number
          responsible_collaborator_id?: string | null
          responsible_id?: string | null
          sku?: string | null
          status?: string
          subcategory?: string | null
          tracked_individually?: boolean
          unit_price?: number
          updated_at?: string
          upgrade_count?: number
        }
        Update: {
          brand?: string | null
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          damaged_quantity?: number
          description?: string | null
          discarded_quantity?: number
          id?: string
          ideal_stock?: number
          in_use_quantity?: number
          last_upgrade_at?: string | null
          location_id?: string | null
          min_stock?: number
          model?: string | null
          name?: string
          notes?: string | null
          quantity?: number
          responsible_collaborator_id?: string | null
          responsible_id?: string | null
          sku?: string | null
          status?: string
          subcategory?: string | null
          tracked_individually?: boolean
          unit_price?: number
          updated_at?: string
          upgrade_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "inventory_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "inventory_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_items_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_items_responsible_collaborator_id_fkey"
            columns: ["responsible_collaborator_id"]
            isOneToOne: false
            referencedRelation: "inventory_collaborators"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_locations: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      inventory_mobile_entries: {
        Row: {
          categoria_id: string | null
          collaborator_id: string | null
          created_at: string
          created_by: string
          data: string
          equipamento: string
          es_text: string | null
          id: string
          patrimonio: string | null
          status: string
          ti_name: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          categoria_id?: string | null
          collaborator_id?: string | null
          created_at?: string
          created_by?: string
          data?: string
          equipamento: string
          es_text?: string | null
          id?: string
          patrimonio?: string | null
          status?: string
          ti_name: string
          tipo: string
        }
        Update: {
          categoria_id?: string | null
          collaborator_id?: string | null
          created_at?: string
          created_by?: string
          data?: string
          equipamento?: string
          es_text?: string | null
          id?: string
          patrimonio?: string | null
          status?: string
          ti_name?: string
          tipo?: string
        }
        Relationships: []
      }
      inventory_movements: {
        Row: {
          asset_id: string | null
          assigned_to: string | null
          collaborator_id: string | null
          created_at: string
          damaged_from: number
          delivery_text: string | null
          department: string | null
          es_text: string | null
          from_location_id: string | null
          id: string
          invoice_number: string | null
          item_id: string
          notes: string | null
          occurred_at: string
          patrimony_number: string | null
          performed_by: string
          quantity: number
          reason: string | null
          serial_number: string | null
          source_movement_id: string | null
          status_from: string | null
          status_to: string | null
          supplier: string | null
          to_location_id: string | null
          type: string
          unit_price: number
          upgrade_details: Json | null
        }
        ComputedFields: never
        Insert: {
          asset_id?: string | null
          assigned_to?: string | null
          collaborator_id?: string | null
          created_at?: string
          damaged_from?: number
          delivery_text?: string | null
          department?: string | null
          es_text?: string | null
          from_location_id?: string | null
          id?: string
          invoice_number?: string | null
          item_id: string
          notes?: string | null
          occurred_at?: string
          patrimony_number?: string | null
          performed_by?: string
          quantity?: number
          reason?: string | null
          serial_number?: string | null
          source_movement_id?: string | null
          status_from?: string | null
          status_to?: string | null
          supplier?: string | null
          to_location_id?: string | null
          type: string
          unit_price?: number
          upgrade_details?: Json | null
        }
        Update: {
          asset_id?: string | null
          assigned_to?: string | null
          collaborator_id?: string | null
          created_at?: string
          damaged_from?: number
          delivery_text?: string | null
          department?: string | null
          es_text?: string | null
          from_location_id?: string | null
          id?: string
          invoice_number?: string | null
          item_id?: string
          notes?: string | null
          occurred_at?: string
          patrimony_number?: string | null
          performed_by?: string
          quantity?: number
          reason?: string | null
          serial_number?: string | null
          source_movement_id?: string | null
          status_from?: string | null
          status_to?: string | null
          supplier?: string | null
          to_location_id?: string | null
          type?: string
          unit_price?: number
          upgrade_details?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_movements_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "inventory_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_collaborator_id_fkey"
            columns: ["collaborator_id"]
            isOneToOne: false
            referencedRelation: "inventory_collaborators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_from_location_id_fkey"
            columns: ["from_location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_source_movement_id_fkey"
            columns: ["source_movement_id"]
            isOneToOne: false
            referencedRelation: "inventory_movements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_to_location_id_fkey"
            columns: ["to_location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_requests: {
        Row: {
          created_at: string
          id: string
          item_id: string
          justification: string | null
          quantity: number
          requester_id: string
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_id: string
          justification?: string | null
          quantity?: number
          requester_id?: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string
          justification?: string | null
          quantity?: number
          requester_id?: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_requests_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_settings: {
        Row: {
          id: boolean
          include_damaged_in_value: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          include_damaged_in_value?: boolean
          updated_at?: string
        }
        Update: {
          id?: boolean
          include_damaged_in_value?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      inventory_stock_resets: {
        Row: {
          created_at: string
          id: string
          performed_by: string | null
          performed_by_email: string | null
          snapshot: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          performed_by?: string | null
          performed_by_email?: string | null
          snapshot?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          id?: string
          performed_by?: string | null
          performed_by_email?: string | null
          snapshot?: NonNullable<Json>
        }
        Relationships: []
      }
      kanban_task_assignees: {
        Row: {
          created_at: string
          task_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          task_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kanban_task_assignees_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "kanban_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      kanban_task_attachments: {
        Row: {
          created_at: string
          file_name: string
          file_path: string
          file_size: number
          id: string
          is_cover: boolean
          mime_type: string
          task_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          file_path: string
          file_size?: number
          id?: string
          is_cover?: boolean
          mime_type: string
          task_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          file_name?: string
          file_path?: string
          file_size?: number
          id?: string
          is_cover?: boolean
          mime_type?: string
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kanban_task_attachments_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "kanban_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      kanban_task_checklist_items: {
        Row: {
          content: string
          created_at: string
          done: boolean
          id: string
          position: number
          task_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          done?: boolean
          id?: string
          position?: number
          task_id: string
        }
        Update: {
          content?: string
          created_at?: string
          done?: boolean
          id?: string
          position?: number
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kanban_task_checklist_items_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "kanban_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      kanban_task_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          images: string[]
          mentions: string[]
          task_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          images?: string[]
          mentions?: string[]
          task_id: string
          user_id?: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          images?: string[]
          mentions?: string[]
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kanban_task_comments_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "kanban_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      kanban_tasks: {
        Row: {
          completed_at: string | null
          cover_file_path: string | null
          cover_preset: string | null
          created_at: string
          created_by: string
          description: string | null
          due_date: string | null
          id: string
          priority: Database["public"]["Enums"]["task_priority"]
          status: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at: string
          xp: number
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          cover_file_path?: string | null
          cover_preset?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          due_date?: string | null
          id?: string
          priority?: Database["public"]["Enums"]["task_priority"]
          status?: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at?: string
          xp?: number
        }
        Update: {
          completed_at?: string | null
          cover_file_path?: string | null
          cover_preset?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          due_date?: string | null
          id?: string
          priority?: Database["public"]["Enums"]["task_priority"]
          status?: Database["public"]["Enums"]["task_status"]
          title?: string
          updated_at?: string
          xp?: number
        }
        Relationships: []
      }
      kanban_time_logs: {
        Row: {
          created_at: string
          description: string | null
          duration_minutes: number
          ended_at: string | null
          id: string
          started_at: string
          task_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          duration_minutes?: number
          ended_at?: string | null
          id?: string
          started_at?: string
          task_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          duration_minutes?: number
          ended_at?: string | null
          id?: string
          started_at?: string
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kanban_time_logs_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "kanban_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          link: string | null
          message: string
          read: boolean
          task_id: string | null
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          link?: string | null
          message: string
          read?: boolean
          task_id?: string | null
          type: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          link?: string | null
          message?: string
          read?: boolean
          task_id?: string | null
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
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
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
        }
        Relationships: []
      }
      purchase_requests: {
        Row: {
          approver_email: string | null
          attachments: NonNullable<Json>
          category: string | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decided_device: string | null
          decided_email: string | null
          decided_ip: string | null
          decided_user_agent: string | null
          decided_via: string | null
          decision_note: string | null
          decision_token_expires_at: string | null
          decision_token_hash: string | null
          description: string | null
          email_sent_at: string | null
          functionality: string | null
          id: string
          items: NonNullable<Json>
          requested_by: string | null
          risks: string | null
          status: string
          supplier: string | null
          title: string
          total_amount: number | null
        }
        ComputedFields: never
        Insert: {
          approver_email?: string | null
          attachments?: NonNullable<Json>
          category?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decided_device?: string | null
          decided_email?: string | null
          decided_ip?: string | null
          decided_user_agent?: string | null
          decided_via?: string | null
          decision_note?: string | null
          decision_token_expires_at?: string | null
          decision_token_hash?: string | null
          description?: string | null
          email_sent_at?: string | null
          functionality?: string | null
          id?: string
          items?: NonNullable<Json>
          requested_by?: string | null
          risks?: string | null
          status?: string
          supplier?: string | null
          title: string
          total_amount?: number | null
        }
        Update: {
          approver_email?: string | null
          attachments?: NonNullable<Json>
          category?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decided_device?: string | null
          decided_email?: string | null
          decided_ip?: string | null
          decided_user_agent?: string | null
          decided_via?: string | null
          decision_note?: string | null
          decision_token_expires_at?: string | null
          decision_token_hash?: string | null
          description?: string | null
          email_sent_at?: string | null
          functionality?: string | null
          id?: string
          items?: NonNullable<Json>
          requested_by?: string | null
          risks?: string | null
          status?: string
          supplier?: string | null
          title?: string
          total_amount?: number | null
        }
        Relationships: []
      }
      recurring_task_history: {
        Row: {
          changed_at: string
          changed_by: string | null
          field: string
          id: string
          new_value: string | null
          old_value: string | null
          task_id: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          field: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          task_id: string
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          field?: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurring_task_history_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      responsibility_history: {
        Row: {
          changed_by: string
          created_at: string
          from_user_id: string | null
          id: string
          task_id: string
          to_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          changed_by: string
          created_at?: string
          from_user_id?: string | null
          id?: string
          task_id: string
          to_user_id?: string | null
        }
        Update: {
          changed_by?: string
          created_at?: string
          from_user_id?: string | null
          id?: string
          task_id?: string
          to_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "responsibility_history_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      sm_briefings: {
        Row: {
          attachments: Json | null
          campaign_id: string | null
          client_id: string
          content: string | null
          created_at: string
          created_by: string
          id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attachments?: Json | null
          campaign_id?: string | null
          client_id: string
          content?: string | null
          created_at?: string
          created_by: string
          id?: string
          title: string
          updated_at?: string
        }
        Update: {
          attachments?: Json | null
          campaign_id?: string | null
          client_id?: string
          content?: string | null
          created_at?: string
          created_by?: string
          id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sm_briefings_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "sm_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sm_briefings_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "sm_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      sm_calendar_events: {
        Row: {
          campaign_id: string | null
          client_id: string | null
          color: string | null
          created_at: string
          created_by: string
          description: string | null
          ends_at: string | null
          id: string
          kind: string
          location: string | null
          starts_at: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          campaign_id?: string | null
          client_id?: string | null
          color?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          ends_at?: string | null
          id?: string
          kind?: string
          location?: string | null
          starts_at: string
          title: string
          updated_at?: string
        }
        Update: {
          campaign_id?: string | null
          client_id?: string | null
          color?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          ends_at?: string | null
          id?: string
          kind?: string
          location?: string | null
          starts_at?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      sm_campaigns: {
        Row: {
          budget: number | null
          client_id: string
          created_at: string
          created_by: string
          end_date: string | null
          id: string
          name: string
          objective: string | null
          start_date: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          budget?: number | null
          client_id: string
          created_at?: string
          created_by: string
          end_date?: string | null
          id?: string
          name: string
          objective?: string | null
          start_date?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          budget?: number | null
          client_id?: string
          created_at?: string
          created_by?: string
          end_date?: string | null
          id?: string
          name?: string
          objective?: string | null
          start_date?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sm_campaigns_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "sm_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      sm_client_users: {
        Row: {
          client_id: string
          created_at: string
          id: string
          is_approver: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          id?: string
          is_approver?: boolean
          user_id: string
        }
        Update: {
          client_id?: string
          created_at?: string
          id?: string
          is_approver?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sm_client_users_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "sm_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      sm_clients: {
        Row: {
          account_owner_id: string | null
          active: boolean
          brand_identity: string | null
          created_at: string
          created_by: string
          general_briefing: string | null
          id: string
          logo_url: string | null
          name: string
          onboarding_completed_at: string | null
          onboarding_started_at: string | null
          plan_formats: string | null
          plan_notes: string | null
          plan_posts_per_month: number | null
          primary_color: string | null
          updated_at: string
          useful_links: Json | null
        }
        ComputedFields: never
        Insert: {
          account_owner_id?: string | null
          active?: boolean
          brand_identity?: string | null
          created_at?: string
          created_by: string
          general_briefing?: string | null
          id?: string
          logo_url?: string | null
          name: string
          onboarding_completed_at?: string | null
          onboarding_started_at?: string | null
          plan_formats?: string | null
          plan_notes?: string | null
          plan_posts_per_month?: number | null
          primary_color?: string | null
          updated_at?: string
          useful_links?: Json | null
        }
        Update: {
          account_owner_id?: string | null
          active?: boolean
          brand_identity?: string | null
          created_at?: string
          created_by?: string
          general_briefing?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          onboarding_completed_at?: string | null
          onboarding_started_at?: string | null
          plan_formats?: string | null
          plan_notes?: string | null
          plan_posts_per_month?: number | null
          primary_color?: string | null
          updated_at?: string
          useful_links?: Json | null
        }
        Relationships: []
      }
      sm_content_types: {
        Row: {
          active: boolean
          created_at: string
          description: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          description?: string | null
          id?: string
          name: string
        }
        Update: {
          active?: boolean
          created_at?: string
          description?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      sm_ideas: {
        Row: {
          client_id: string | null
          converted_to_post_id: string | null
          created_at: string
          created_by: string
          description: string | null
          id: string
          status: string
          tags: string[] | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          converted_to_post_id?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          status?: string
          tags?: string[] | null
          title: string
          updated_at?: string
        }
        Update: {
          client_id?: string | null
          converted_to_post_id?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          status?: string
          tags?: string[] | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sm_ideas_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "sm_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sm_ideas_converted_to_post_id_fkey"
            columns: ["converted_to_post_id"]
            isOneToOne: false
            referencedRelation: "sm_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      sm_metrics: {
        Row: {
          clicks: number | null
          comments_count: number | null
          conversions: number | null
          created_at: string
          created_by: string
          id: string
          impressions: number | null
          likes: number | null
          measured_at: string
          post_id: string
          reach: number | null
          saves: number | null
          shares: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          clicks?: number | null
          comments_count?: number | null
          conversions?: number | null
          created_at?: string
          created_by: string
          id?: string
          impressions?: number | null
          likes?: number | null
          measured_at?: string
          post_id: string
          reach?: number | null
          saves?: number | null
          shares?: number | null
          updated_at?: string
        }
        Update: {
          clicks?: number | null
          comments_count?: number | null
          conversions?: number | null
          created_at?: string
          created_by?: string
          id?: string
          impressions?: number | null
          likes?: number | null
          measured_at?: string
          post_id?: string
          reach?: number | null
          saves?: number | null
          shares?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sm_metrics_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "sm_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      sm_post_approvals: {
        Row: {
          approver_id: string
          comments: string | null
          created_at: string
          id: string
          level: string
          post_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          approver_id: string
          comments?: string | null
          created_at?: string
          id?: string
          level: string
          post_id: string
          status?: string
        }
        Update: {
          approver_id?: string
          comments?: string | null
          created_at?: string
          id?: string
          level?: string
          post_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "sm_post_approvals_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "sm_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      sm_post_attachments: {
        Row: {
          created_at: string
          file_name: string
          file_path: string
          file_size: number
          id: string
          mime_type: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          file_path: string
          file_size?: number
          id?: string
          mime_type: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          file_name?: string
          file_path?: string
          file_size?: number
          id?: string
          mime_type?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sm_post_attachments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "sm_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      sm_post_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          mentions: string[] | null
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          mentions?: string[] | null
          post_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          mentions?: string[] | null
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sm_post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "sm_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      sm_posts: {
        Row: {
          assigned_to: string | null
          campaign_id: string | null
          caption: string | null
          client_id: string
          content_type_id: string | null
          created_at: string
          created_by: string
          hashtags: string | null
          id: string
          is_recurring_template: boolean
          last_spawned_at: string | null
          network_id: string | null
          notes: string | null
          parent_recurring_post_id: string | null
          priority: Database["public"]["Enums"]["sm_priority"]
          published_at: string | null
          recurrence_interval: number | null
          recurrence_type: string | null
          recurrence_until: string | null
          scheduled_at: string | null
          status: Database["public"]["Enums"]["sm_post_status"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          campaign_id?: string | null
          caption?: string | null
          client_id: string
          content_type_id?: string | null
          created_at?: string
          created_by: string
          hashtags?: string | null
          id?: string
          is_recurring_template?: boolean
          last_spawned_at?: string | null
          network_id?: string | null
          notes?: string | null
          parent_recurring_post_id?: string | null
          priority?: Database["public"]["Enums"]["sm_priority"]
          published_at?: string | null
          recurrence_interval?: number | null
          recurrence_type?: string | null
          recurrence_until?: string | null
          scheduled_at?: string | null
          status?: Database["public"]["Enums"]["sm_post_status"]
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          campaign_id?: string | null
          caption?: string | null
          client_id?: string
          content_type_id?: string | null
          created_at?: string
          created_by?: string
          hashtags?: string | null
          id?: string
          is_recurring_template?: boolean
          last_spawned_at?: string | null
          network_id?: string | null
          notes?: string | null
          parent_recurring_post_id?: string | null
          priority?: Database["public"]["Enums"]["sm_priority"]
          published_at?: string | null
          recurrence_interval?: number | null
          recurrence_type?: string | null
          recurrence_until?: string | null
          scheduled_at?: string | null
          status?: Database["public"]["Enums"]["sm_post_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sm_posts_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "sm_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sm_posts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "sm_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sm_posts_content_type_id_fkey"
            columns: ["content_type_id"]
            isOneToOne: false
            referencedRelation: "sm_content_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sm_posts_network_id_fkey"
            columns: ["network_id"]
            isOneToOne: false
            referencedRelation: "sm_social_networks"
            referencedColumns: ["id"]
          },
        ]
      }
      sm_recurring_task_history: {
        Row: {
          changed_at: string
          changed_by: string | null
          field: string
          id: string
          new_value: string | null
          old_value: string | null
          task_id: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          field: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          task_id: string
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          field?: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sm_recurring_task_history_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "sm_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      sm_sla_config: {
        Row: {
          hours: number
          priority: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          hours: number
          priority: string
          updated_at?: string
        }
        Update: {
          hours?: number
          priority?: string
          updated_at?: string
        }
        Relationships: []
      }
      sm_social_networks: {
        Row: {
          active: boolean
          created_at: string
          icon: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          icon?: string | null
          id?: string
          name: string
        }
        Update: {
          active?: boolean
          created_at?: string
          icon?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      sm_task_checklist_items: {
        Row: {
          created_at: string
          created_by: string
          done: boolean
          id: string
          sort_order: number
          task_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          done?: boolean
          id?: string
          sort_order?: number
          task_id: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          done?: boolean
          id?: string
          sort_order?: number
          task_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      sm_task_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          mentions: string[]
          task_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          mentions?: string[]
          task_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          mentions?: string[]
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sm_task_comments_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "sm_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      sm_task_template_items: {
        Row: {
          created_at: string
          created_by: string
          id: string
          sort_order: number
          template_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          sort_order?: number
          template_id: string
          title: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          sort_order?: number
          template_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "sm_task_template_items_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "sm_task_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      sm_task_templates: {
        Row: {
          client_id: string | null
          created_at: string
          created_by: string
          description: string | null
          id: string
          name: string
          priority: Database["public"]["Enums"]["sm_priority"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          name: string
          priority?: Database["public"]["Enums"]["sm_priority"]
          title: string
          updated_at?: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          name?: string
          priority?: Database["public"]["Enums"]["sm_priority"]
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      sm_task_time_logs: {
        Row: {
          created_at: string
          description: string | null
          duration_minutes: number | null
          ended_at: string | null
          id: string
          started_at: string
          task_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          duration_minutes?: number | null
          ended_at?: string | null
          id?: string
          started_at?: string
          task_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          duration_minutes?: number | null
          ended_at?: string | null
          id?: string
          started_at?: string
          task_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sm_task_time_logs_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "sm_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      sm_tasks: {
        Row: {
          approval_link: string | null
          approval_notes: string | null
          approval_status: string | null
          approver_id: string | null
          assigned_to: string | null
          billable: string | null
          campaign_id: string | null
          client_id: string | null
          created_at: string
          created_by: string
          description: string | null
          discard_reason: string | null
          due_date: string | null
          id: string
          is_approval_step: boolean
          is_recurring_template: boolean
          last_spawned_at: string | null
          nature: string
          parent_recurring_task_id: string | null
          priority: Database["public"]["Enums"]["sm_priority"]
          recurrence_business_day_direction: string
          recurrence_day_of_month: number | null
          recurrence_days: string[]
          recurrence_deadline_days: number | null
          recurrence_interval: number | null
          recurrence_months: number[]
          recurrence_only_business_days: boolean
          recurrence_start_time: string
          recurrence_type: string | null
          recurrence_until: string | null
          requires_approval: boolean
          stage: string | null
          status: string
          title: string
          updated_at: string
          workflow_id: string | null
          workflow_step_id: string | null
        }
        ComputedFields: never
        Insert: {
          approval_link?: string | null
          approval_notes?: string | null
          approval_status?: string | null
          approver_id?: string | null
          assigned_to?: string | null
          billable?: string | null
          campaign_id?: string | null
          client_id?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          discard_reason?: string | null
          due_date?: string | null
          id?: string
          is_approval_step?: boolean
          is_recurring_template?: boolean
          last_spawned_at?: string | null
          nature?: string
          parent_recurring_task_id?: string | null
          priority?: Database["public"]["Enums"]["sm_priority"]
          recurrence_business_day_direction?: string
          recurrence_day_of_month?: number | null
          recurrence_days?: string[]
          recurrence_deadline_days?: number | null
          recurrence_interval?: number | null
          recurrence_months?: number[]
          recurrence_only_business_days?: boolean
          recurrence_start_time?: string
          recurrence_type?: string | null
          recurrence_until?: string | null
          requires_approval?: boolean
          stage?: string | null
          status?: string
          title: string
          updated_at?: string
          workflow_id?: string | null
          workflow_step_id?: string | null
        }
        Update: {
          approval_link?: string | null
          approval_notes?: string | null
          approval_status?: string | null
          approver_id?: string | null
          assigned_to?: string | null
          billable?: string | null
          campaign_id?: string | null
          client_id?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          discard_reason?: string | null
          due_date?: string | null
          id?: string
          is_approval_step?: boolean
          is_recurring_template?: boolean
          last_spawned_at?: string | null
          nature?: string
          parent_recurring_task_id?: string | null
          priority?: Database["public"]["Enums"]["sm_priority"]
          recurrence_business_day_direction?: string
          recurrence_day_of_month?: number | null
          recurrence_days?: string[]
          recurrence_deadline_days?: number | null
          recurrence_interval?: number | null
          recurrence_months?: number[]
          recurrence_only_business_days?: boolean
          recurrence_start_time?: string
          recurrence_type?: string | null
          recurrence_until?: string | null
          requires_approval?: boolean
          stage?: string | null
          status?: string
          title?: string
          updated_at?: string
          workflow_id?: string | null
          workflow_step_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sm_tasks_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "sm_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sm_tasks_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "sm_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      sm_workflow_step_items: {
        Row: {
          created_at: string
          created_by: string
          id: string
          sort_order: number
          step_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          sort_order?: number
          step_id: string
          title: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          sort_order?: number
          step_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "sm_workflow_step_items_step_id_fkey"
            columns: ["step_id"]
            isOneToOne: false
            referencedRelation: "sm_workflow_steps"
            referencedColumns: ["id"]
          },
        ]
      }
      sm_workflow_steps: {
        Row: {
          assigned_to: string | null
          created_at: string
          created_by: string
          days_offset: number
          description: string | null
          id: string
          is_approval: boolean
          sort_order: number
          title: string
          updated_at: string
          workflow_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          created_at?: string
          created_by: string
          days_offset?: number
          description?: string | null
          id?: string
          is_approval?: boolean
          sort_order?: number
          title: string
          updated_at?: string
          workflow_id: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          created_by?: string
          days_offset?: number
          description?: string | null
          id?: string
          is_approval?: boolean
          sort_order?: number
          title?: string
          updated_at?: string
          workflow_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sm_workflow_steps_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "sm_workflows"
            referencedColumns: ["id"]
          },
        ]
      }
      sm_workflows: {
        Row: {
          active: boolean
          created_at: string
          created_by: string
          description: string | null
          id: string
          is_default_operation: boolean
          name: string
          service: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          is_default_operation?: boolean
          name: string
          service?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          is_default_operation?: boolean
          name?: string
          service?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      support_catalog: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          id: string
          kind: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      support_trail_unlocks: {
        Row: {
          level: number
          unlocked_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          level: number
          unlocked_at?: string
          user_id: string
        }
        Update: {
          level?: number
          unlocked_at?: string
          user_id?: string
        }
        Relationships: []
      }
      system_backups: {
        Row: {
          auth_user_count: number
          created_at: string
          created_by: string | null
          created_by_email: string | null
          error_message: string | null
          file_name: string | null
          file_path: string | null
          file_size_bytes: number | null
          id: string
          label: string | null
          row_count: number
          status: string
          table_count: number
          table_summary: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          auth_user_count?: number
          created_at?: string
          created_by?: string | null
          created_by_email?: string | null
          error_message?: string | null
          file_name?: string | null
          file_path?: string | null
          file_size_bytes?: number | null
          id?: string
          label?: string | null
          row_count?: number
          status?: string
          table_count?: number
          table_summary?: NonNullable<Json>
        }
        Update: {
          auth_user_count?: number
          created_at?: string
          created_by?: string | null
          created_by_email?: string | null
          error_message?: string | null
          file_name?: string | null
          file_path?: string | null
          file_size_bytes?: number | null
          id?: string
          label?: string | null
          row_count?: number
          status?: string
          table_count?: number
          table_summary?: NonNullable<Json>
        }
        Relationships: []
      }
      tarefas_gestta: {
        Row: {
          baixado: string
          cliente: string
          cnpj_cpf: string
          competencia: string
          data_conclusao: string | null
          data_legal: string | null
          departamento: string
          feito_atrasado: string
          feito_com_multa: string
          id: string
          importado_em: string
          nome: string
          origem: string
          responsavel: string
          status: string
          tipo: string
          vencimento: string | null
        }
        ComputedFields: never
        Insert: {
          baixado?: string
          cliente?: string
          cnpj_cpf?: string
          competencia?: string
          data_conclusao?: string | null
          data_legal?: string | null
          departamento?: string
          feito_atrasado?: string
          feito_com_multa?: string
          id: string
          importado_em?: string
          nome?: string
          origem?: string
          responsavel?: string
          status?: string
          tipo?: string
          vencimento?: string | null
        }
        Update: {
          baixado?: string
          cliente?: string
          cnpj_cpf?: string
          competencia?: string
          data_conclusao?: string | null
          data_legal?: string | null
          departamento?: string
          feito_atrasado?: string
          feito_com_multa?: string
          id?: string
          importado_em?: string
          nome?: string
          origem?: string
          responsavel?: string
          status?: string
          tipo?: string
          vencimento?: string | null
        }
        Relationships: []
      }
      task_attachments: {
        Row: {
          created_at: string
          file_name: string
          file_path: string
          file_size: number
          id: string
          mime_type: string
          task_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          file_path: string
          file_size?: number
          id?: string
          mime_type: string
          task_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          file_name?: string
          file_path?: string
          file_size?: number
          id?: string
          mime_type?: string
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_attachments_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_checklist_items: {
        Row: {
          content: string
          created_at: string
          done: boolean
          id: string
          position: number
          task_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          done?: boolean
          id?: string
          position?: number
          task_id: string
        }
        Update: {
          content?: string
          created_at?: string
          done?: boolean
          id?: string
          position?: number
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_checklist_items_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_dependencies: {
        Row: {
          created_at: string
          created_by: string
          depends_on_task_id: string
          id: string
          line_color: string | null
          task_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          depends_on_task_id: string
          id?: string
          line_color?: string | null
          task_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          depends_on_task_id?: string
          id?: string
          line_color?: string | null
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_dependencies_depends_on_task_id_fkey"
            columns: ["depends_on_task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_dependencies_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_events: {
        Row: {
          created_at: string
          description: string | null
          event_type: string
          id: string
          metadata: Json | null
          task_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          event_type: string
          id?: string
          metadata?: Json | null
          task_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          event_type?: string
          id?: string
          metadata?: Json | null
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_events_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_flow_steps: {
        Row: {
          assignee_id: string | null
          created_at: string
          done: boolean
          done_at: string | null
          done_by: string | null
          due_date: string | null
          id: string
          position: number
          task_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          assignee_id?: string | null
          created_at?: string
          done?: boolean
          done_at?: string | null
          done_by?: string | null
          due_date?: string | null
          id?: string
          position?: number
          task_id: string
          title: string
        }
        Update: {
          assignee_id?: string | null
          created_at?: string
          done?: boolean
          done_at?: string | null
          done_by?: string | null
          due_date?: string | null
          id?: string
          position?: number
          task_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_flow_steps_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          assigned_to: string | null
          closed_at: string | null
          closed_by: string | null
          created_at: string
          created_by: string
          description: string | null
          due_date: string | null
          id: string
          is_recurring_template: boolean
          last_spawned_at: string | null
          legal_date: string | null
          legal_is_business_day: boolean
          meta_date: string | null
          meta_is_business_day: boolean
          parent_recurring_task_id: string | null
          priority: Database["public"]["Enums"]["task_priority"]
          recurrence_business_day_direction: string
          recurrence_day_of_month: number | null
          recurrence_days: string[]
          recurrence_deadline_days: number | null
          recurrence_interval: number | null
          recurrence_months: number[]
          recurrence_only_business_days: boolean
          recurrence_start_time: string
          recurrence_type: string | null
          recurrence_until: string | null
          status: Database["public"]["Enums"]["task_status"]
          support_equipment: string | null
          support_real_reason: string | null
          support_site: string | null
          support_solution: string | null
          support_system: string | null
          support_tags: string[]
          support_technical_notes: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          due_date?: string | null
          id?: string
          is_recurring_template?: boolean
          last_spawned_at?: string | null
          legal_date?: string | null
          legal_is_business_day?: boolean
          meta_date?: string | null
          meta_is_business_day?: boolean
          parent_recurring_task_id?: string | null
          priority?: Database["public"]["Enums"]["task_priority"]
          recurrence_business_day_direction?: string
          recurrence_day_of_month?: number | null
          recurrence_days?: string[]
          recurrence_deadline_days?: number | null
          recurrence_interval?: number | null
          recurrence_months?: number[]
          recurrence_only_business_days?: boolean
          recurrence_start_time?: string
          recurrence_type?: string | null
          recurrence_until?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          support_equipment?: string | null
          support_real_reason?: string | null
          support_site?: string | null
          support_solution?: string | null
          support_system?: string | null
          support_tags?: string[]
          support_technical_notes?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          due_date?: string | null
          id?: string
          is_recurring_template?: boolean
          last_spawned_at?: string | null
          legal_date?: string | null
          legal_is_business_day?: boolean
          meta_date?: string | null
          meta_is_business_day?: boolean
          parent_recurring_task_id?: string | null
          priority?: Database["public"]["Enums"]["task_priority"]
          recurrence_business_day_direction?: string
          recurrence_day_of_month?: number | null
          recurrence_days?: string[]
          recurrence_deadline_days?: number | null
          recurrence_interval?: number | null
          recurrence_months?: number[]
          recurrence_only_business_days?: boolean
          recurrence_start_time?: string
          recurrence_type?: string | null
          recurrence_until?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          support_equipment?: string | null
          support_real_reason?: string | null
          support_site?: string | null
          support_solution?: string | null
          support_system?: string | null
          support_tags?: string[]
          support_technical_notes?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      time_logs: {
        Row: {
          description: string | null
          duration_minutes: number
          ended_at: string | null
          id: string
          logged_at: string
          started_at: string
          task_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          duration_minutes?: number
          ended_at?: string | null
          id?: string
          logged_at?: string
          started_at?: string
          task_id: string
          user_id: string
        }
        Update: {
          description?: string | null
          duration_minutes?: number
          ended_at?: string | null
          id?: string
          logged_at?: string
          started_at?: string
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_logs_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      user_automation_visibility: {
        Row: {
          automation_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          automation_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          automation_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_automation_visibility_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "automations"
            referencedColumns: ["id"]
          },
        ]
      }
      user_global_sector_access: {
        Row: {
          created_at: string
          granted_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          granted_by?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_medals: {
        Row: {
          awarded_at: string
          id: string
          medal_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          awarded_at?: string
          id?: string
          medal_key: string
          user_id: string
        }
        Update: {
          awarded_at?: string
          id?: string
          medal_key?: string
          user_id?: string
        }
        Relationships: []
      }
      user_menu_access: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          menu_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: string
          menu_key: string
          user_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          menu_key?: string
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
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_sector_history: {
        Row: {
          changed_at: string
          changed_by: string | null
          id: string
          new_sectors: string[]
          old_sectors: string[]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          id?: string
          new_sectors?: string[]
          old_sectors?: string[]
          user_id: string
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          id?: string
          new_sectors?: string[]
          old_sectors?: string[]
          user_id?: string
        }
        Relationships: []
      }
      user_sectors: {
        Row: {
          created_at: string
          id: string
          sector: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          sector: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          sector?: string
          user_id?: string
        }
        Relationships: []
      }
      user_social_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["social_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["social_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["social_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_systems: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          system: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: string
          system: string
          user_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          system?: string
          user_id?: string
        }
        Relationships: []
      }
      user_task_visibility: {
        Row: {
          created_at: string
          id: string
          target_user_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          target_user_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          target_user_id?: string
          user_id?: string
        }
        Relationships: []
      }
      xp_ledger: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          id: string
          reason: string | null
          ref_id: string | null
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          id?: string
          reason?: string | null
          ref_id?: string | null
          source: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          id?: string
          reason?: string | null
          ref_id?: string | null
          source?: string
          user_id?: string
        }
        Relationships: []
      }
      xp_logs: {
        Row: {
          action: string
          created_at: string
          id: string
          task_id: string
          user_id: string
          xp_earned: number
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: string
          task_id: string
          user_id: string
          xp_earned?: number
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          task_id?: string
          user_id?: string
          xp_earned?: number
        }
        Relationships: [
          {
            foreignKeyName: "xp_logs_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      xp_seeds: {
        Row: {
          created_at: string
          note: string | null
          user_id: string
          xp: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          note?: string | null
          user_id: string
          xp?: number
        }
        Update: {
          created_at?: string
          note?: string | null
          user_id?: string
          xp?: number
        }
        Relationships: []
      }
      xp_settings: {
        Row: {
          description: string | null
          key: string
          updated_at: string
          value: number
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          key: string
          updated_at?: string
          value: number
        }
        Update: {
          description?: string | null
          key?: string
          updated_at?: string
          value?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _eval_attrs: { Args: Record<PropertyKey, never>; Returns: string[] }
      _eval_recompute: { Args: { _cycle: string }; Returns: undefined }
      _gamification_stats_compute: {
        Args: Record<PropertyKey, never>
        Returns: {
          automations_done: number
          avatar_url: string
          chamados_done: number
          full_name: string
          ledger_xp: number
          medal_months: Json
          medals_month: number
          medals_year: number
          seed_xp: number
          tasks_done: number
          total_xp: number
          user_id: string
        }[]
      }
      _sync_automation_trail: { Args: { _uid: string }; Returns: undefined }
      _sync_support_trail: { Args: { _uid: string }; Returns: undefined }
      acknowledge_change_alerts: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      admin_list_user_assignments: {
        Args: { _include_closed?: boolean; _user_id: string }
        Returns: {
          id: string
          kind: string
          status: string
          title: string
        }[]
      }
      admin_transfer_assignments: {
        Args: { _from: string; _items: Json; _to: string }
        Returns: number
      }
      arquivar_almoxarifado: { Args: Record<PropertyKey, never>; Returns: Json }
      arquivar_ativos: { Args: Record<PropertyKey, never>; Returns: Json }
      automation_set_assignees: {
        Args: { _automation_id: string; _user_ids: string[]; _xp: number[] }
        Returns: undefined
      }
      award_xp: {
        Args: { _action: string; _task_id: string; _user_id: string }
        Returns: undefined
      }
      backup_dump_table: { Args: { p_table: string }; Returns: Json }
      backup_list_tables: {
        Args: Record<PropertyKey, never>
        Returns: {
          table_name: string
        }[]
      }
      can_edit_automation_title: {
        Args: { _user_id: string }
        Returns: boolean
      }
      can_manage_automation: {
        Args: { _automation_id: string; _user: string }
        Returns: boolean
      }
      can_manage_recurring_tasks: { Args: { _uid: string }; Returns: boolean }
      can_request_purchase: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      can_view_automation: {
        Args: { _automation_id: string; _user: string }
        Returns: boolean
      }
      can_view_purchases: { Args: Record<PropertyKey, never>; Returns: boolean }
      eval_admin_correct_score: {
        Args: {
          _attribute: string
          _cycle: string
          _evaluated: string
          _evaluator: string
          _motivo: string
          _score: number
        }
        Returns: undefined
      }
      eval_close_cycle: { Args: { _cycle: string }; Returns: undefined }
      eval_open_cycle: {
        Args: {
          _ends: string
          _participants: string[]
          _starts: string
          _title: string
        }
        Returns: string
      }
      eval_submit_scores: {
        Args: { _cycle: string; _evaluated: string; _scores: Json }
        Returns: undefined
      }
      gamification_snapshot_take: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      gamification_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          automations_done: number
          avatar_url: string
          chamados_done: number
          full_name: string
          ledger_xp: number
          medal_months: Json
          medals_month: number
          medals_year: number
          seed_xp: number
          snapshot_at: string
          tasks_done: number
          total_xp: number
          user_id: string
        }[]
      }
      get_admin_user_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      get_automation_requester_by_email: {
        Args: { _email: string }
        Returns: {
          sector: string
          user_id: string
        }[]
      }
      get_developer_user_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      get_gestor_user_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      get_or_create_direct_chat: { Args: { _other: string }; Returns: string }
      get_social_assignable_user_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      get_support_assignable_user_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      get_ti_assignable_user_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      has_global_automation_access: {
        Args: { _user: string }
        Returns: boolean
      }
      has_global_sector_access: { Args: { _user_id: string }; Returns: boolean }
      has_inventory_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_sector_access: {
        Args: { _sector: string; _user_id: string }
        Returns: boolean
      }
      has_social_access: { Args: { _user_id: string }; Returns: boolean }
      has_social_role: {
        Args: {
          _role: Database["public"]["Enums"]["social_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_ti_write: { Args: { _user_id: string }; Returns: boolean }
      hippocampus_tutorials_add: {
        Args: { p_body: string; p_title: string }
        Returns: {
          body: string
          created_at: string
          created_by: string | null
          id: string
          title: string
        }
        SetofOptions: {
          from: "*"
          to: "hippocampus_tutorials"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      hippocampus_tutorials_delete: {
        Args: { p_id: string }
        Returns: undefined
      }
      hippocampus_tutorials_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          body: string
          created_at: string
          created_by: string | null
          id: string
          title: string
        }[]
        SetofOptions: {
          from: "*"
          to: "hippocampus_tutorials"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      hippocampus_vault_add: {
        Args: { p_content: string; p_keyword: string; p_title: string }
        Returns: {
          content: string
          created_at: string
          created_by: string | null
          id: string
          title: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "hippocampus_vault_items"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      hippocampus_vault_change_keyword: {
        Args: { p_new: string; p_old: string }
        Returns: undefined
      }
      hippocampus_vault_check_member: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      hippocampus_vault_delete: {
        Args: { p_id: string; p_keyword: string }
        Returns: undefined
      }
      hippocampus_vault_list: {
        Args: { p_keyword: string }
        Returns: {
          content: string
          created_at: string
          created_by: string | null
          id: string
          title: string | null
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "hippocampus_vault_items"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      hippocampus_vault_set_keyword: {
        Args: { p_keyword: string }
        Returns: undefined
      }
      hippocampus_vault_status: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      hippocampus_vault_update: {
        Args: {
          p_content: string
          p_id: string
          p_keyword: string
          p_title: string
        }
        Returns: {
          content: string
          created_at: string
          created_by: string | null
          id: string
          title: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "hippocampus_vault_items"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      hippocampus_vault_verify: {
        Args: { p_keyword: string }
        Returns: undefined
      }
      is_automation_requester: { Args: { _user_id: string }; Returns: boolean }
      is_chat_participant: {
        Args: { _conv: string; _user: string }
        Returns: boolean
      }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      is_super_deleter: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_support_catalog_editor: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_support_ticket_editor: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      kanban_can_delete: { Args: { _task_id: string }; Returns: boolean }
      kanban_can_edit: { Args: { _task_id: string }; Returns: boolean }
      kanban_set_assignees: {
        Args: { _task_id: string; _user_ids: string[] }
        Returns: undefined
      }
      pending_change_alerts: {
        Args: Record<PropertyKey, never>
        Returns: {
          automation_id: string
          created_at: string
          description: string
          event_id: string
          requester: string
          title: string
        }[]
      }
      recuperar_almoxarifado: { Args: { _batch: string }; Returns: Json }
      recuperar_colaboradores: { Args: { _batch: string }; Returns: Json }
      recuperar_departamentos: { Args: { _batch: string }; Returns: Json }
      rename_automation: {
        Args: { _automation_id: string; _new_title: string }
        Returns: Json
      }
      revert_inventory_movement: {
        Args: {
          _asset_id: string
          _damaged_from: number
          _exclude_id: string
          _item_id: string
          _quantity: number
          _type: string
        }
        Returns: undefined
      }
      salvar_adm_ti: { Args: { _rows: Json }; Returns: number }
      save_asset_batch: { Args: { _rows: Json }; Returns: Json }
      save_entry_batch: { Args: { _rows: Json }; Returns: Json }
      save_exit_batch: { Args: { _rows: Json }; Returns: Json }
      task_time_totals: {
        Args: Record<PropertyKey, never>
        Returns: {
          task_id: string
          total_minutes: number
        }[]
      }
      tasks_page: {
        Args: {
          _date_from?: string
          _date_to?: string
          _page?: number
          _priority?: string
          _recurring?: boolean
          _selected_user?: string
          _statuses?: string[]
          _weekday?: string
        }
        Returns: Json
      }
      user_client_ids: { Args: { _user_id: string }; Returns: string[] }
      user_sector_codes: { Args: { _user_id: string }; Returns: string[] }
      zerar_estoque: { Args: Record<PropertyKey, never>; Returns: number }
    }
    Enums: {
      app_role: "admin" | "member" | "dev" | "lider" | "gestor" | "suporte"
      sm_post_status:
        | "ideia"
        | "roteiro"
        | "design"
        | "revisao_interna"
        | "aprovacao_cliente"
        | "agendado"
        | "publicado"
        | "reprovado"
      sm_priority: "low" | "medium" | "high" | "urgent"
      social_role:
        | "admin"
        | "gestor"
        | "social_media"
        | "designer"
        | "redator"
        | "cliente"
      task_priority: "low" | "medium" | "high" | "urgent"
      task_status:
        | "backlog"
        | "pending"
        | "todo"
        | "in_progress"
        | "review"
        | "done"
        | "discarded"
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
      app_role: ["admin", "member", "dev", "lider", "gestor", "suporte"],
      sm_post_status: [
        "ideia",
        "roteiro",
        "design",
        "revisao_interna",
        "aprovacao_cliente",
        "agendado",
        "publicado",
        "reprovado",
      ],
      sm_priority: ["low", "medium", "high", "urgent"],
      social_role: [
        "admin",
        "gestor",
        "social_media",
        "designer",
        "redator",
        "cliente",
      ],
      task_priority: ["low", "medium", "high", "urgent"],
      task_status: [
        "backlog",
        "pending",
        "todo",
        "in_progress",
        "review",
        "done",
        "discarded",
      ],
    },
  },
} as const
