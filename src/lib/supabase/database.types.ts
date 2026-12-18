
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
            "app_settings": {
                  Row: {
                    "bank_details": string | null,"company_name": string,"default_orientation_fee_paise": number,"default_reviewer_rate_paise": number,"id": number,"receipt_prefix": string,"updated_at": string,"upi_payee_name": string | null,"upi_vpa": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "bank_details"?: string | null,"company_name"?: string,"default_orientation_fee_paise"?: number,"default_reviewer_rate_paise"?: number,"id"?: number,"receipt_prefix"?: string,"updated_at"?: string,"upi_payee_name"?: string | null,"upi_vpa"?: string | null
                  }
                  Update: {
                    "bank_details"?: string | null,"company_name"?: string,"default_orientation_fee_paise"?: number,"default_reviewer_rate_paise"?: number,"id"?: number,"receipt_prefix"?: string,"updated_at"?: string,"upi_payee_name"?: string | null,"upi_vpa"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"id": number,"new_data": Json | null,"old_data": Json | null,"record_id": string,"table_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"id"?: never,"new_data"?: Json | null,"old_data"?: Json | null,"record_id": string,"table_name": string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"id"?: never,"new_data"?: Json | null,"old_data"?: Json | null,"record_id"?: string,"table_name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"client_visits": {
                  Row: {
                    "client_id": string,"created_at": string,"employee_id": string,"id": string,"location": string,"outcome": string | null,"project_id": string | null,"purpose": string,"updated_at": string,"visited_on": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client_id": string,"created_at"?: string,"employee_id"?: string,"id"?: string,"location": string,"outcome"?: string | null,"project_id"?: string | null,"purpose": string,"updated_at"?: string,"visited_on": string
                  }
                  Update: {
                    "client_id"?: string,"created_at"?: string,"employee_id"?: string,"id"?: string,"location"?: string,"outcome"?: string | null,"project_id"?: string | null,"purpose"?: string,"updated_at"?: string,"visited_on"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "client_visits_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "client_visits_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "client_visits_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    }
                  ]
                },"clients": {
                  Row: {
                    "city": string | null,"company": string | null,"created_at": string,"email": string | null,"id": string,"name": string,"notes": string | null,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "city"?: string | null,"company"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"name": string,"notes"?: string | null,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "city"?: string | null,"company"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"consultations": {
                  Row: {
                    "client_id": string | null,"contact_email": string | null,"contact_name": string | null,"contact_phone": string | null,"created_at": string,"duration_minutes": number,"host_id": string,"id": string,"location": string | null,"meeting_link": string | null,"mode": Database["public"]['Enums']["consultation_mode"],"notes": string | null,"project_id": string | null,"scheduled_at": string,"status": Database["public"]['Enums']["consultation_status"],"topic": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client_id"?: string | null,"contact_email"?: string | null,"contact_name"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"duration_minutes"?: number,"host_id"?: string,"id"?: string,"location"?: string | null,"meeting_link"?: string | null,"mode"?: Database["public"]['Enums']["consultation_mode"],"notes"?: string | null,"project_id"?: string | null,"scheduled_at": string,"status"?: Database["public"]['Enums']["consultation_status"],"topic": string,"updated_at"?: string
                  }
                  Update: {
                    "client_id"?: string | null,"contact_email"?: string | null,"contact_name"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"duration_minutes"?: number,"host_id"?: string,"id"?: string,"location"?: string | null,"meeting_link"?: string | null,"mode"?: Database["public"]['Enums']["consultation_mode"],"notes"?: string | null,"project_id"?: string | null,"scheduled_at"?: string,"status"?: Database["public"]['Enums']["consultation_status"],"topic"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "consultations_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "consultations_host_id_fkey"
      columns: ["host_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "consultations_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    }
                  ]
                },"employees": {
                  Row: {
                    "created_at": string,"designation": string | null,"employment_type": Database["public"]['Enums']["employment_type"],"joined_on": string | null,"location": string | null,"notes": string | null,"pay_rate_paise": number | null,"pay_type": Database["public"]['Enums']["pay_type"] | null,"profile_id": string,"skills": (string)[],"updated_at": string,"upi_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"designation"?: string | null,"employment_type"?: Database["public"]['Enums']["employment_type"],"joined_on"?: string | null,"location"?: string | null,"notes"?: string | null,"pay_rate_paise"?: number | null,"pay_type"?: Database["public"]['Enums']["pay_type"] | null,"profile_id": string,"skills"?: (string)[],"updated_at"?: string,"upi_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"designation"?: string | null,"employment_type"?: Database["public"]['Enums']["employment_type"],"joined_on"?: string | null,"location"?: string | null,"notes"?: string | null,"pay_rate_paise"?: number | null,"pay_type"?: Database["public"]['Enums']["pay_type"] | null,"profile_id"?: string,"skills"?: (string)[],"updated_at"?: string,"upi_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "employees_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"enrollments": {
                  Row: {
                    "created_at": string,"created_by": string | null,"current_week": number,"ended_on": string | null,"fresher_override": boolean,"id": string,"override_reason": string | null,"started_on": string,"status": Database["public"]['Enums']["enrollment_status"],"student_id": string,"track_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"current_week"?: number,"ended_on"?: string | null,"fresher_override"?: boolean,"id"?: string,"override_reason"?: string | null,"started_on"?: string,"status"?: Database["public"]['Enums']["enrollment_status"],"student_id": string,"track_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"current_week"?: number,"ended_on"?: string | null,"fresher_override"?: boolean,"id"?: string,"override_reason"?: string | null,"started_on"?: string,"status"?: Database["public"]['Enums']["enrollment_status"],"student_id"?: string,"track_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "enrollments_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enrollments_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enrollments_track_id_fkey"
      columns: ["track_id"]
isOneToOne: false
      referencedRelation: "tracks"
      referencedColumns: ["id"]
    }
                  ]
                },"expense_categories": {
                  Row: {
                    "created_at": string,"id": string,"is_active": boolean,"name": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id": string,"is_active"?: boolean,"name": string,"sort_order"?: number
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"expenses": {
                  Row: {
                    "amount_paise": number,"category_id": string,"claimant_id": string | null,"client_visit_id": string | null,"created_at": string,"created_by": string | null,"id": string,"notes": string | null,"payment_method": Database["public"]['Enums']["payment_method"] | null,"receipt_path": string | null,"reimbursed_on": string | null,"reimbursement_ref": string | null,"review_note": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"spent_on": string,"status": Database["public"]['Enums']["expense_status"],"title": string,"updated_at": string,"vendor": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise": number,"category_id": string,"claimant_id"?: string | null,"client_visit_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"notes"?: string | null,"payment_method"?: Database["public"]['Enums']["payment_method"] | null,"receipt_path"?: string | null,"reimbursed_on"?: string | null,"reimbursement_ref"?: string | null,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"spent_on": string,"status": Database["public"]['Enums']["expense_status"],"title": string,"updated_at"?: string,"vendor"?: string | null
                  }
                  Update: {
                    "amount_paise"?: number,"category_id"?: string,"claimant_id"?: string | null,"client_visit_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"notes"?: string | null,"payment_method"?: Database["public"]['Enums']["payment_method"] | null,"receipt_path"?: string | null,"reimbursed_on"?: string | null,"reimbursement_ref"?: string | null,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"spent_on"?: string,"status"?: Database["public"]['Enums']["expense_status"],"title"?: string,"updated_at"?: string,"vendor"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "expenses_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "expense_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_claimant_id_fkey"
      columns: ["claimant_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_client_visit_id_fkey"
      columns: ["client_visit_id"]
isOneToOne: false
      referencedRelation: "client_visits"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"leads": {
                  Row: {
                    "created_at": string,"created_by": string | null,"details": string | null,"email": string | null,"full_name": string,"id": string,"interested_track": string | null,"next_follow_up_on": string | null,"phone": string | null,"source": string | null,"status": Database["public"]['Enums']["lead_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"details"?: string | null,"email"?: string | null,"full_name": string,"id"?: string,"interested_track"?: string | null,"next_follow_up_on"?: string | null,"phone"?: string | null,"source"?: string | null,"status"?: Database["public"]['Enums']["lead_status"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"details"?: string | null,"email"?: string | null,"full_name"?: string,"id"?: string,"interested_track"?: string | null,"next_follow_up_on"?: string | null,"phone"?: string | null,"source"?: string | null,"status"?: Database["public"]['Enums']["lead_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "leads_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_interested_track_fkey"
      columns: ["interested_track"]
isOneToOne: false
      referencedRelation: "tracks"
      referencedColumns: ["id"]
    }
                  ]
                },"leave_requests": {
                  Row: {
                    "created_at": string,"employee_id": string,"end_on": string,"id": string,"leave_type": Database["public"]['Enums']["leave_type"],"reason": string | null,"review_note": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"start_on": string,"status": Database["public"]['Enums']["leave_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"employee_id"?: string,"end_on": string,"id"?: string,"leave_type": Database["public"]['Enums']["leave_type"],"reason"?: string | null,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"start_on": string,"status"?: Database["public"]['Enums']["leave_status"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"employee_id"?: string,"end_on"?: string,"id"?: string,"leave_type"?: Database["public"]['Enums']["leave_type"],"reason"?: string | null,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"start_on"?: string,"status"?: Database["public"]['Enums']["leave_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "leave_requests_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leave_requests_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"milestones": {
                  Row: {
                    "completed_on": string | null,"created_at": string,"description": string | null,"due_on": string | null,"id": string,"project_id": string,"sort_order": number,"status": Database["public"]['Enums']["milestone_status"],"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_on"?: string | null,"created_at"?: string,"description"?: string | null,"due_on"?: string | null,"id"?: string,"project_id": string,"sort_order"?: number,"status"?: Database["public"]['Enums']["milestone_status"],"title": string,"updated_at"?: string
                  }
                  Update: {
                    "completed_on"?: string | null,"created_at"?: string,"description"?: string | null,"due_on"?: string | null,"id"?: string,"project_id"?: string,"sort_order"?: number,"status"?: Database["public"]['Enums']["milestone_status"],"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "milestones_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string | null,"created_at": string,"data": NonNullable<Json>,"email_attempts": number,"email_error": string | null,"email_status": Database["public"]['Enums']["email_status"],"emailed_at": string | null,"href": string | null,"id": string,"kind": Database["public"]['Enums']["notification_kind"],"next_attempt_at": string,"read_at": string | null,"recipient_id": string,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"created_at"?: string,"data"?: NonNullable<Json>,"email_attempts"?: number,"email_error"?: string | null,"email_status"?: Database["public"]['Enums']["email_status"],"emailed_at"?: string | null,"href"?: string | null,"id"?: string,"kind": Database["public"]['Enums']["notification_kind"],"next_attempt_at"?: string,"read_at"?: string | null,"recipient_id": string,"title": string
                  }
                  Update: {
                    "body"?: string | null,"created_at"?: string,"data"?: NonNullable<Json>,"email_attempts"?: number,"email_error"?: string | null,"email_status"?: Database["public"]['Enums']["email_status"],"emailed_at"?: string | null,"href"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["notification_kind"],"next_attempt_at"?: string,"read_at"?: string | null,"recipient_id"?: string,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_recipient_id_fkey"
      columns: ["recipient_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"orientations": {
                  Row: {
                    "completed_at": string | null,"conducted_by": string | null,"created_at": string,"created_by": string | null,"fee_paise": number,"id": string,"meeting_url": string | null,"notes": string | null,"scheduled_at": string,"status": Database["public"]['Enums']["session_status"],"student_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string | null,"conducted_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"fee_paise": number,"id"?: string,"meeting_url"?: string | null,"notes"?: string | null,"scheduled_at": string,"status"?: Database["public"]['Enums']["session_status"],"student_id": string,"updated_at"?: string
                  }
                  Update: {
                    "completed_at"?: string | null,"conducted_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"fee_paise"?: number,"id"?: string,"meeting_url"?: string | null,"notes"?: string | null,"scheduled_at"?: string,"status"?: Database["public"]['Enums']["session_status"],"student_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "orientations_conducted_by_fkey"
      columns: ["conducted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orientations_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orientations_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount_paise": number,"created_at": string,"description": string | null,"id": string,"method": Database["public"]['Enums']["payment_method"] | null,"notes": string | null,"orientation_id": string | null,"paid_at": string | null,"purpose": Database["public"]['Enums']["payment_purpose"],"razorpay_order_id": string | null,"razorpay_payment_id": string | null,"receipt_number": string | null,"recorded_by": string | null,"review_id": string | null,"status": Database["public"]['Enums']["payment_status"],"student_id": string,"transaction_ref": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise": number,"created_at"?: string,"description"?: string | null,"id"?: string,"method"?: Database["public"]['Enums']["payment_method"] | null,"notes"?: string | null,"orientation_id"?: string | null,"paid_at"?: string | null,"purpose": Database["public"]['Enums']["payment_purpose"],"razorpay_order_id"?: string | null,"razorpay_payment_id"?: string | null,"receipt_number"?: string | null,"recorded_by"?: string | null,"review_id"?: string | null,"status"?: Database["public"]['Enums']["payment_status"],"student_id": string,"transaction_ref"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "amount_paise"?: number,"created_at"?: string,"description"?: string | null,"id"?: string,"method"?: Database["public"]['Enums']["payment_method"] | null,"notes"?: string | null,"orientation_id"?: string | null,"paid_at"?: string | null,"purpose"?: Database["public"]['Enums']["payment_purpose"],"razorpay_order_id"?: string | null,"razorpay_payment_id"?: string | null,"receipt_number"?: string | null,"recorded_by"?: string | null,"review_id"?: string | null,"status"?: Database["public"]['Enums']["payment_status"],"student_id"?: string,"transaction_ref"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_orientation_id_fkey"
      columns: ["orientation_id"]
isOneToOne: false
      referencedRelation: "orientations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"email": string,"full_name": string,"id": string,"is_active": boolean,"phone": string | null,"role": Database["public"]['Enums']["app_role"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"full_name": string,"id": string,"is_active"?: boolean,"phone"?: string | null,"role"?: Database["public"]['Enums']["app_role"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"full_name"?: string,"id"?: string,"is_active"?: boolean,"phone"?: string | null,"role"?: Database["public"]['Enums']["app_role"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"project_billing": {
                  Row: {
                    "amount_paise": number,"created_at": string,"due_on": string | null,"id": string,"milestone_id": string | null,"notes": string | null,"payment_method": Database["public"]['Enums']["payment_method"] | null,"project_id": string,"received_on": string | null,"reference": string | null,"status": Database["public"]['Enums']["billing_status"],"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise": number,"created_at"?: string,"due_on"?: string | null,"id"?: string,"milestone_id"?: string | null,"notes"?: string | null,"payment_method"?: Database["public"]['Enums']["payment_method"] | null,"project_id": string,"received_on"?: string | null,"reference"?: string | null,"status"?: Database["public"]['Enums']["billing_status"],"title": string,"updated_at"?: string
                  }
                  Update: {
                    "amount_paise"?: number,"created_at"?: string,"due_on"?: string | null,"id"?: string,"milestone_id"?: string | null,"notes"?: string | null,"payment_method"?: Database["public"]['Enums']["payment_method"] | null,"project_id"?: string,"received_on"?: string | null,"reference"?: string | null,"status"?: Database["public"]['Enums']["billing_status"],"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "project_billing_milestone_id_fkey"
      columns: ["milestone_id"]
isOneToOne: false
      referencedRelation: "milestones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "project_billing_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    }
                  ]
                },"project_members": {
                  Row: {
                    "added_at": string,"employee_id": string,"project_id": string,"role": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "added_at"?: string,"employee_id": string,"project_id": string,"role"?: string | null
                  }
                  Update: {
                    "added_at"?: string,"employee_id"?: string,"project_id"?: string,"role"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "project_members_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "project_members_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    }
                  ]
                },"projects": {
                  Row: {
                    "client_id": string | null,"completed_on": string | null,"created_at": string,"created_by": string | null,"description": string | null,"due_on": string | null,"id": string,"name": string,"service": Database["public"]['Enums']["project_service"],"start_on": string | null,"status": Database["public"]['Enums']["project_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client_id"?: string | null,"completed_on"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"due_on"?: string | null,"id"?: string,"name": string,"service": Database["public"]['Enums']["project_service"],"start_on"?: string | null,"status"?: Database["public"]['Enums']["project_status"],"updated_at"?: string
                  }
                  Update: {
                    "client_id"?: string | null,"completed_on"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"due_on"?: string | null,"id"?: string,"name"?: string,"service"?: Database["public"]['Enums']["project_service"],"start_on"?: string | null,"status"?: Database["public"]['Enums']["project_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "projects_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "projects_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"review_scorecards": {
                  Row: {
                    "communication": number,"concept_clarity": number,"implementation": number,"improvements": string | null,"problem_solving": number,"review_id": string,"strengths": string | null,"submitted_at": string,"submitted_by": string | null,"summary": string,"visible_to_student": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "communication": number,"concept_clarity": number,"implementation": number,"improvements"?: string | null,"problem_solving": number,"review_id": string,"strengths"?: string | null,"submitted_at"?: string,"submitted_by"?: string | null,"summary": string,"visible_to_student"?: boolean
                  }
                  Update: {
                    "communication"?: number,"concept_clarity"?: number,"implementation"?: number,"improvements"?: string | null,"problem_solving"?: number,"review_id"?: string,"strengths"?: string | null,"submitted_at"?: string,"submitted_by"?: string | null,"summary"?: string,"visible_to_student"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_scorecards_review_id_fkey"
      columns: ["review_id"]
isOneToOne: true
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_scorecards_submitted_by_fkey"
      columns: ["submitted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reviewer_earnings": {
                  Row: {
                    "amount_paise": number | null,"created_at": string,"id": string,"minutes": number,"payout_id": string | null,"rate_paise": number,"review_id": string,"reviewer_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise"?: never,"created_at"?: string,"id"?: string,"minutes": number,"payout_id"?: string | null,"rate_paise": number,"review_id": string,"reviewer_id": string
                  }
                  Update: {
                    "amount_paise"?: never,"created_at"?: string,"id"?: string,"minutes"?: number,"payout_id"?: string | null,"rate_paise"?: number,"review_id"?: string,"reviewer_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviewer_earnings_payout_id_fkey"
      columns: ["payout_id"]
isOneToOne: false
      referencedRelation: "reviewer_payouts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviewer_earnings_review_id_fkey"
      columns: ["review_id"]
isOneToOne: true
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviewer_earnings_reviewer_id_fkey"
      columns: ["reviewer_id"]
isOneToOne: false
      referencedRelation: "reviewers"
      referencedColumns: ["profile_id"]
    }
                  ]
                },"reviewer_payouts": {
                  Row: {
                    "amount_paise": number,"created_at": string,"id": string,"method": Database["public"]['Enums']["payment_method"],"notes": string | null,"paid_on": string,"recorded_by": string | null,"reference": string | null,"reviewer_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise": number,"created_at"?: string,"id"?: string,"method": Database["public"]['Enums']["payment_method"],"notes"?: string | null,"paid_on"?: string,"recorded_by"?: string | null,"reference"?: string | null,"reviewer_id": string
                  }
                  Update: {
                    "amount_paise"?: number,"created_at"?: string,"id"?: string,"method"?: Database["public"]['Enums']["payment_method"],"notes"?: string | null,"paid_on"?: string,"recorded_by"?: string | null,"reference"?: string | null,"reviewer_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviewer_payouts_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviewer_payouts_reviewer_id_fkey"
      columns: ["reviewer_id"]
isOneToOne: false
      referencedRelation: "reviewers"
      referencedColumns: ["profile_id"]
    }
                  ]
                },"reviewers": {
                  Row: {
                    "available_slots": (Database["public"]['Enums']["reviewer_slot"])[],"companies": string | null,"created_at": string,"experience_years": number | null,"expertise": (string)[],"hourly_rate_paise": number,"is_active": boolean,"is_external": boolean,"profile_id": string,"projects": string | null,"qualification": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "available_slots"?: (Database["public"]['Enums']["reviewer_slot"])[],"companies"?: string | null,"created_at"?: string,"experience_years"?: number | null,"expertise"?: (string)[],"hourly_rate_paise": number,"is_active"?: boolean,"is_external"?: boolean,"profile_id": string,"projects"?: string | null,"qualification"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "available_slots"?: (Database["public"]['Enums']["reviewer_slot"])[],"companies"?: string | null,"created_at"?: string,"experience_years"?: number | null,"expertise"?: (string)[],"hourly_rate_paise"?: number,"is_active"?: boolean,"is_external"?: boolean,"profile_id"?: string,"projects"?: string | null,"qualification"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviewers_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reviews": {
                  Row: {
                    "attempt": number,"completed_at": string | null,"created_at": string,"created_by": string | null,"duration_minutes": number,"enrollment_id": string,"id": string,"meeting_url": string | null,"module_id": string | null,"outcome": Database["public"]['Enums']["review_outcome"] | null,"price_paise": number,"reminder_sent_at": string | null,"reviewer_id": string,"scheduled_at": string,"status": Database["public"]['Enums']["session_status"],"updated_at": string,"week_number": number
                  }
                  ComputedFields: never
                  Insert: {
                    "attempt"?: number,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"duration_minutes"?: number,"enrollment_id": string,"id"?: string,"meeting_url"?: string | null,"module_id"?: string | null,"outcome"?: Database["public"]['Enums']["review_outcome"] | null,"price_paise": number,"reminder_sent_at"?: string | null,"reviewer_id": string,"scheduled_at": string,"status"?: Database["public"]['Enums']["session_status"],"updated_at"?: string,"week_number": number
                  }
                  Update: {
                    "attempt"?: number,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"duration_minutes"?: number,"enrollment_id"?: string,"id"?: string,"meeting_url"?: string | null,"module_id"?: string | null,"outcome"?: Database["public"]['Enums']["review_outcome"] | null,"price_paise"?: number,"reminder_sent_at"?: string | null,"reviewer_id"?: string,"scheduled_at"?: string,"status"?: Database["public"]['Enums']["session_status"],"updated_at"?: string,"week_number"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_enrollment_id_fkey"
      columns: ["enrollment_id"]
isOneToOne: false
      referencedRelation: "enrollments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_module_id_fkey"
      columns: ["module_id"]
isOneToOne: false
      referencedRelation: "roadmap_modules"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_reviewer_id_fkey"
      columns: ["reviewer_id"]
isOneToOne: false
      referencedRelation: "reviewers"
      referencedColumns: ["profile_id"]
    }
                  ]
                },"roadmap_modules": {
                  Row: {
                    "created_at": string,"deliverables": string | null,"enrollment_id": string,"id": string,"objectives": string | null,"resources": NonNullable<Json>,"status": Database["public"]['Enums']["module_status"],"student_done_at": string | null,"submission_note": string | null,"submission_url": string | null,"submitted_at": string | null,"title": string,"updated_at": string,"week_number": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deliverables"?: string | null,"enrollment_id": string,"id"?: string,"objectives"?: string | null,"resources"?: NonNullable<Json>,"status"?: Database["public"]['Enums']["module_status"],"student_done_at"?: string | null,"submission_note"?: string | null,"submission_url"?: string | null,"submitted_at"?: string | null,"title": string,"updated_at"?: string,"week_number": number
                  }
                  Update: {
                    "created_at"?: string,"deliverables"?: string | null,"enrollment_id"?: string,"id"?: string,"objectives"?: string | null,"resources"?: NonNullable<Json>,"status"?: Database["public"]['Enums']["module_status"],"student_done_at"?: string | null,"submission_note"?: string | null,"submission_url"?: string | null,"submitted_at"?: string | null,"title"?: string,"updated_at"?: string,"week_number"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "roadmap_modules_enrollment_id_fkey"
      columns: ["enrollment_id"]
isOneToOne: false
      referencedRelation: "enrollments"
      referencedColumns: ["id"]
    }
                  ]
                },"students": {
                  Row: {
                    "assessed_level": Database["public"]['Enums']["skill_level"] | null,"assessment_notes": string | null,"city": string | null,"created_at": string,"created_by": string | null,"current_activity": string | null,"education": string | null,"email": string,"full_name": string,"github_url": string | null,"goal": string | null,"id": string,"is_fresher": boolean | null,"lead_id": string | null,"linkedin_url": string | null,"past_experience": string | null,"phone": string | null,"portfolio_url": string | null,"profile_completed_at": string | null,"profile_id": string | null,"skills": (string)[],"status": Database["public"]['Enums']["student_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assessed_level"?: Database["public"]['Enums']["skill_level"] | null,"assessment_notes"?: string | null,"city"?: string | null,"created_at"?: string,"created_by"?: string | null,"current_activity"?: string | null,"education"?: string | null,"email": string,"full_name": string,"github_url"?: string | null,"goal"?: string | null,"id"?: string,"is_fresher"?: boolean | null,"lead_id"?: string | null,"linkedin_url"?: string | null,"past_experience"?: string | null,"phone"?: string | null,"portfolio_url"?: string | null,"profile_completed_at"?: string | null,"profile_id"?: string | null,"skills"?: (string)[],"status"?: Database["public"]['Enums']["student_status"],"updated_at"?: string
                  }
                  Update: {
                    "assessed_level"?: Database["public"]['Enums']["skill_level"] | null,"assessment_notes"?: string | null,"city"?: string | null,"created_at"?: string,"created_by"?: string | null,"current_activity"?: string | null,"education"?: string | null,"email"?: string,"full_name"?: string,"github_url"?: string | null,"goal"?: string | null,"id"?: string,"is_fresher"?: boolean | null,"lead_id"?: string | null,"linkedin_url"?: string | null,"past_experience"?: string | null,"phone"?: string | null,"portfolio_url"?: string | null,"profile_completed_at"?: string | null,"profile_id"?: string | null,"skills"?: (string)[],"status"?: Database["public"]['Enums']["student_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "students_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "students_lead_id_fkey"
      columns: ["lead_id"]
isOneToOne: true
      referencedRelation: "leads"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "students_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"tasks": {
                  Row: {
                    "assignee_id": string | null,"completed_at": string | null,"created_at": string,"created_by": string | null,"description": string | null,"due_on": string | null,"id": string,"milestone_id": string | null,"position": number,"priority": Database["public"]['Enums']["task_priority"],"project_id": string,"status": Database["public"]['Enums']["task_status"],"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assignee_id"?: string | null,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"due_on"?: string | null,"id"?: string,"milestone_id"?: string | null,"position"?: number,"priority"?: Database["public"]['Enums']["task_priority"],"project_id": string,"status"?: Database["public"]['Enums']["task_status"],"title": string,"updated_at"?: string
                  }
                  Update: {
                    "assignee_id"?: string | null,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"due_on"?: string | null,"id"?: string,"milestone_id"?: string | null,"position"?: number,"priority"?: Database["public"]['Enums']["task_priority"],"project_id"?: string,"status"?: Database["public"]['Enums']["task_status"],"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_assignee_id_fkey"
      columns: ["assignee_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_milestone_id_fkey"
      columns: ["milestone_id"]
isOneToOne: false
      referencedRelation: "milestones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    }
                  ]
                },"tracks": {
                  Row: {
                    "allows_freshers": boolean,"created_at": string,"description": string | null,"id": string,"is_active": boolean,"name": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "allows_freshers"?: boolean,"created_at"?: string,"description"?: string | null,"id": string,"is_active"?: boolean,"name": string,"sort_order"?: number
                  }
                  Update: {
                    "allows_freshers"?: boolean,"created_at"?: string,"description"?: string | null,"id"?: string,"is_active"?: boolean,"name"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"work_logs": {
                  Row: {
                    "created_at": string,"employee_id": string,"id": string,"minutes": number,"project_id": string | null,"summary": string,"updated_at": string,"work_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"employee_id"?: string,"id"?: string,"minutes": number,"project_id"?: string | null,"summary": string,"updated_at"?: string,"work_date": string
                  }
                  Update: {
                    "created_at"?: string,"employee_id"?: string,"id"?: string,"minutes"?: number,"project_id"?: string | null,"summary"?: string,"updated_at"?: string,"work_date"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "work_logs_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_logs_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "money_ledger": {
                  Row: {
                    "amount_paise": number | null,"direction": string | null,"id": string | null,"occurred_on": string | null,"party": string | null,"reference": string | null,"source": string | null,"title": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "admin_dashboard_summary":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_update_profile":
{ Args: { "p_is_active": boolean,"p_profile_id": string,"p_role": Database["public"]['Enums']["app_role"] }; Returns: undefined
                           },
"attach_razorpay_order":
{ Args: { "p_order_id": string,"p_payment_id": string }; Returns: undefined
                           },
"calendar_event":
{ Args: { "p_method": string,"p_minutes": number,"p_start": string,"p_title": string,"p_uid": string,"p_url": string }; Returns: Json
                           },
"can_see_client":
{ Args: { "p_client_id": string }; Returns: boolean
                           },
"claim_notification_emails":
{ Args: { "p_limit"?: number }; Returns: {
              "body": string,"data": Json,"email": string,"full_name": string,"href": string,"id": string,"kind": Database["public"]['Enums']["notification_kind"],"title": string
            }[]
                           },
"complete_notification_email":
{ Args: { "p_error"?: string,"p_id": string,"p_ok": boolean }; Returns: undefined
                           },
"complete_orientation":
{ Args: { "p_level": Database["public"]['Enums']["skill_level"],"p_notes": string,"p_orientation_id": string }; Returns: undefined
                           },
"confirm_razorpay_payment":
{ Args: { "p_amount_paise": number,"p_order_id": string,"p_razorpay_payment_id": string }; Returns: string
                           },
"current_app_role":
{ Args: Record<PropertyKey, never>; Returns: Database["public"]['Enums']["app_role"]
                           },
"current_student_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"enqueue_review_reminders":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"enroll_student":
{ Args: { "p_fresher_override": boolean,"p_override_reason": string,"p_student_id": string,"p_track_id": string }; Returns: string
                           },
"finance_report":
{ Args: { "p_from": string,"p_to": string }; Returns: Json
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_project_member":
{ Args: { "p_project_id": string }; Returns: boolean
                           },
"ist_label":
{ Args: { "p_at": string }; Returns: string
                           },
"ist_today":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"money_ledger_totals":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "credit_count": number,"credited_paise": number,"debit_count": number,"debited_paise": number
            }[]
                           },
"notify":
{ Args: { "p_body": string,"p_data"?: Json,"p_href": string,"p_kind": Database["public"]['Enums']["notification_kind"],"p_recipient": string,"p_title": string }; Returns: undefined
                           },
"record_reviewer_payout":
{ Args: { "p_earning_ids": (string)[],"p_method": Database["public"]['Enums']["payment_method"],"p_notes": string,"p_paid_on": string,"p_reference": string,"p_reviewer_id": string }; Returns: string
                           },
"reviewer_balances":
{ Args: Record<PropertyKey, never>; Returns: {
              "paid_paise": number,"reviewer_id": string,"unpaid_count": number,"unpaid_paise": number
            }[]
                           },
"reviewer_can_access_enrollment":
{ Args: { "p_enrollment_id": string }; Returns: boolean
                           },
"reviewer_can_access_student":
{ Args: { "p_student_id": string }; Returns: boolean
                           },
"shares_project_with":
{ Args: { "p_profile_id": string }; Returns: boolean
                           },
"student_owns_enrollment":
{ Args: { "p_enrollment_id": string }; Returns: boolean
                           },
"submit_module_progress":
{ Args: { "p_done": boolean,"p_module_id": string,"p_note": string,"p_url": string }; Returns: undefined
                           },
"submit_review_scorecard":
{ Args: { "p_communication": number,"p_concept_clarity": number,"p_implementation": number,"p_improvements": string,"p_outcome": Database["public"]['Enums']["review_outcome"],"p_problem_solving": number,"p_review_id": string,"p_strengths": string,"p_summary": string,"p_visible_to_student": boolean }; Returns: undefined
                           }
          }
          Enums: {
            "app_role": "admin"|"reviewer"|"employee"|"student","billing_status": "due"|"received"|"cancelled","consultation_mode": "online"|"phone"|"in_person","consultation_status": "scheduled"|"completed"|"cancelled"|"no_show","email_status": "pending"|"sending"|"sent"|"failed"|"skipped","employment_type": "freelancer"|"part_time"|"full_time","enrollment_status": "active"|"switched"|"completed"|"dropped","expense_status": "pending"|"approved"|"rejected"|"reimbursed"|"paid","lead_status": "cold"|"unqualified"|"warm"|"hot"|"future"|"junk","leave_status": "pending"|"approved"|"rejected"|"cancelled","leave_type": "casual"|"sick"|"unpaid"|"other","milestone_status": "planned"|"in_progress"|"completed","module_status": "not_started"|"in_progress"|"completed"|"repeat","notification_kind": "review_scheduled"|"review_updated"|"review_cancelled"|"review_reminder"|"feedback_published"|"orientation_scheduled"|"orientation_updated"|"orientation_cancelled"|"payment_due"|"payment_received"|"payment_issue"|"claim_decided"|"claim_reimbursed"|"leave_decided"|"task_assigned"|"work_submitted","pay_type": "hourly"|"monthly"|"per_project","payment_method": "upi"|"bank_transfer"|"cash"|"other"|"razorpay","payment_purpose": "orientation"|"review"|"other","payment_status": "pending"|"paid"|"cancelled"|"refunded","project_service": "web_development"|"software_development"|"ai_application"|"custom_agent"|"other","project_status": "proposed"|"active"|"on_hold"|"completed"|"cancelled","review_outcome": "pass"|"repeat","reviewer_slot": "early_morning"|"daytime"|"evening"|"night","session_status": "scheduled"|"completed"|"cancelled"|"no_show","skill_level": "beginner"|"intermediate"|"advanced","student_status": "orientation_pending"|"active"|"paused"|"completed"|"dropped","task_priority": "low"|"medium"|"high"|"urgent","task_status": "todo"|"in_progress"|"review"|"done"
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
            "app_role": ["admin", "reviewer", "employee", "student"],"billing_status": ["due", "received", "cancelled"],"consultation_mode": ["online", "phone", "in_person"],"consultation_status": ["scheduled", "completed", "cancelled", "no_show"],"email_status": ["pending", "sending", "sent", "failed", "skipped"],"employment_type": ["freelancer", "part_time", "full_time"],"enrollment_status": ["active", "switched", "completed", "dropped"],"expense_status": ["pending", "approved", "rejected", "reimbursed", "paid"],"lead_status": ["cold", "unqualified", "warm", "hot", "future", "junk"],"leave_status": ["pending", "approved", "rejected", "cancelled"],"leave_type": ["casual", "sick", "unpaid", "other"],"milestone_status": ["planned", "in_progress", "completed"],"module_status": ["not_started", "in_progress", "completed", "repeat"],"notification_kind": ["review_scheduled", "review_updated", "review_cancelled", "review_reminder", "feedback_published", "orientation_scheduled", "orientation_updated", "orientation_cancelled", "payment_due", "payment_received", "payment_issue", "claim_decided", "claim_reimbursed", "leave_decided", "task_assigned", "work_submitted"],"pay_type": ["hourly", "monthly", "per_project"],"payment_method": ["upi", "bank_transfer", "cash", "other", "razorpay"],"payment_purpose": ["orientation", "review", "other"],"payment_status": ["pending", "paid", "cancelled", "refunded"],"project_service": ["web_development", "software_development", "ai_application", "custom_agent", "other"],"project_status": ["proposed", "active", "on_hold", "completed", "cancelled"],"review_outcome": ["pass", "repeat"],"reviewer_slot": ["early_morning", "daytime", "evening", "night"],"session_status": ["scheduled", "completed", "cancelled", "no_show"],"skill_level": ["beginner", "intermediate", "advanced"],"student_status": ["orientation_pending", "active", "paused", "completed", "dropped"],"task_priority": ["low", "medium", "high", "urgent"],"task_status": ["todo", "in_progress", "review", "done"]
          }
        }
} as const
