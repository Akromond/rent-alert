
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
            "alert_events": {
                  Row: {
                    "distance_m": number | null,"fired_at": string,"id": string,"listing_id": string,"opened_at": string | null,"source": Database["public"]['Enums']["alert_source"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "distance_m"?: number | null,"fired_at"?: string,"id"?: string,"listing_id": string,"opened_at"?: string | null,"source": Database["public"]['Enums']["alert_source"],"user_id": string
                  }
                  Update: {
                    "distance_m"?: number | null,"fired_at"?: string,"id"?: string,"listing_id"?: string,"opened_at"?: string | null,"source"?: Database["public"]['Enums']["alert_source"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "alert_events_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "alert_events_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "alert_events_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"alert_prefs": {
                  Row: {
                    "driving_mode": boolean,"driving_radius_m": number,"enabled": boolean,"max_per_day": number,"max_rent": number | null,"min_rent": number | null,"quiet_end": string | null,"quiet_start": string | null,"radius_m": number,"types": (Database["public"]['Enums']["property_type"])[],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "driving_mode"?: boolean,"driving_radius_m"?: number,"enabled"?: boolean,"max_per_day"?: number,"max_rent"?: number | null,"min_rent"?: number | null,"quiet_end"?: string | null,"quiet_start"?: string | null,"radius_m"?: number,"types"?: (Database["public"]['Enums']["property_type"])[],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "driving_mode"?: boolean,"driving_radius_m"?: number,"enabled"?: boolean,"max_per_day"?: number,"max_rent"?: number | null,"min_rent"?: number | null,"quiet_end"?: string | null,"quiet_start"?: string | null,"radius_m"?: number,"types"?: (Database["public"]['Enums']["property_type"])[],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "alert_prefs_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "alert_prefs_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"app_config": {
                  Row: {
                    "key": string,"updated_at": string,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "key": string,"updated_at"?: string,"value": NonNullable<Json>
                  }
                  Update: {
                    "key"?: string,"updated_at"?: string,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"conversations": {
                  Row: {
                    "created_at": string,"id": string,"landlord_id": string,"landlord_unread": number,"last_message_at": string | null,"last_message_preview": string | null,"listing_id": string,"tenant_id": string,"tenant_unread": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"landlord_id": string,"landlord_unread"?: number,"last_message_at"?: string | null,"last_message_preview"?: string | null,"listing_id": string,"tenant_id": string,"tenant_unread"?: number
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"landlord_id"?: string,"landlord_unread"?: number,"last_message_at"?: string | null,"last_message_preview"?: string | null,"listing_id"?: string,"tenant_id"?: string,"tenant_unread"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversations_landlord_id_fkey"
      columns: ["landlord_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversations_landlord_id_fkey"
      columns: ["landlord_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversations_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversations_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversations_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"favorites": {
                  Row: {
                    "created_at": string,"listing_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"listing_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"listing_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "favorites_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "favorites_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "favorites_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"landlord_verifications": {
                  Row: {
                    "card_back_path": string | null,"card_front_path": string | null,"consent_at": string | null,"documents_purged_at": string | null,"ghana_card_cipher": string | null,"ghana_card_hash": string,"ghana_card_last4": string,"id": string,"kind": Database["public"]['Enums']["verification_kind"],"legal_name": string,"match_result": string,"match_score": number | null,"method": string,"provider": string | null,"provider_reference": string | null,"review_notes": string | null,"reviewed_at": string | null,"reviewer_id": string | null,"selfie_path": string | null,"status": Database["public"]['Enums']["review_status"],"submitted_at": string,"user_id": string,"verified_name": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "card_back_path"?: string | null,"card_front_path"?: string | null,"consent_at"?: string | null,"documents_purged_at"?: string | null,"ghana_card_cipher"?: string | null,"ghana_card_hash": string,"ghana_card_last4": string,"id"?: string,"kind"?: Database["public"]['Enums']["verification_kind"],"legal_name": string,"match_result"?: string,"match_score"?: number | null,"method"?: string,"provider"?: string | null,"provider_reference"?: string | null,"review_notes"?: string | null,"reviewed_at"?: string | null,"reviewer_id"?: string | null,"selfie_path"?: string | null,"status"?: Database["public"]['Enums']["review_status"],"submitted_at"?: string,"user_id": string,"verified_name"?: string | null
                  }
                  Update: {
                    "card_back_path"?: string | null,"card_front_path"?: string | null,"consent_at"?: string | null,"documents_purged_at"?: string | null,"ghana_card_cipher"?: string | null,"ghana_card_hash"?: string,"ghana_card_last4"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["verification_kind"],"legal_name"?: string,"match_result"?: string,"match_score"?: number | null,"method"?: string,"provider"?: string | null,"provider_reference"?: string | null,"review_notes"?: string | null,"reviewed_at"?: string | null,"reviewer_id"?: string | null,"selfie_path"?: string | null,"status"?: Database["public"]['Enums']["review_status"],"submitted_at"?: string,"user_id"?: string,"verified_name"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "landlord_verifications_reviewer_id_fkey"
      columns: ["reviewer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "landlord_verifications_reviewer_id_fkey"
      columns: ["reviewer_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "landlord_verifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "landlord_verifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"listing_leads": {
                  Row: {
                    "created_at": string,"id": number,"kind": Database["public"]['Enums']["lead_kind"],"listing_id": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"kind": Database["public"]['Enums']["lead_kind"],"listing_id": string,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"kind"?: Database["public"]['Enums']["lead_kind"],"listing_id"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "listing_leads_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listing_leads_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listing_leads_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"listing_photos": {
                  Row: {
                    "blurhash": string | null,"created_at": string,"height": number | null,"id": string,"listing_id": string,"path": string,"position": number,"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "blurhash"?: string | null,"created_at"?: string,"height"?: number | null,"id"?: string,"listing_id": string,"path": string,"position"?: number,"width"?: number | null
                  }
                  Update: {
                    "blurhash"?: string | null,"created_at"?: string,"height"?: number | null,"id"?: string,"listing_id"?: string,"path"?: string,"position"?: number,"width"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "listing_photos_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    }
                  ]
                },"listings": {
                  Row: {
                    "advance_months": number,"amenities": (string)[],"available_from": string | null,"bathrooms": number | null,"bedrooms": number | null,"cover_photo_path": string | null,"created_at": string,"deposit_ghs": number | null,"description": string,"expires_at": string | null,"expiry_reminded_at": string | null,"featured_until": string | null,"id": string,"location": unknown,"owner_id": string,"photo_count": number,"property_id": string,"published_at": string | null,"region": Database["public"]['Enums']["ghana_region"],"rent_ghs": number,"rented_at": string | null,"review_notes": string | null,"status": Database["public"]['Enums']["listing_status"],"town": string,"type": Database["public"]['Enums']["property_type"],"updated_at": string,"view_count": number
                  }
                  ComputedFields: never
                  Insert: {
                    "advance_months": number,"amenities"?: (string)[],"available_from"?: string | null,"bathrooms"?: number | null,"bedrooms"?: number | null,"cover_photo_path"?: string | null,"created_at"?: string,"deposit_ghs"?: number | null,"description": string,"expires_at"?: string | null,"expiry_reminded_at"?: string | null,"featured_until"?: string | null,"id"?: string,"location": unknown,"owner_id": string,"photo_count"?: number,"property_id": string,"published_at"?: string | null,"region": Database["public"]['Enums']["ghana_region"],"rent_ghs": number,"rented_at"?: string | null,"review_notes"?: string | null,"status"?: Database["public"]['Enums']["listing_status"],"town": string,"type": Database["public"]['Enums']["property_type"],"updated_at"?: string,"view_count"?: number
                  }
                  Update: {
                    "advance_months"?: number,"amenities"?: (string)[],"available_from"?: string | null,"bathrooms"?: number | null,"bedrooms"?: number | null,"cover_photo_path"?: string | null,"created_at"?: string,"deposit_ghs"?: number | null,"description"?: string,"expires_at"?: string | null,"expiry_reminded_at"?: string | null,"featured_until"?: string | null,"id"?: string,"location"?: unknown,"owner_id"?: string,"photo_count"?: number,"property_id"?: string,"published_at"?: string | null,"region"?: Database["public"]['Enums']["ghana_region"],"rent_ghs"?: number,"rented_at"?: string | null,"review_notes"?: string | null,"status"?: Database["public"]['Enums']["listing_status"],"town"?: string,"type"?: Database["public"]['Enums']["property_type"],"updated_at"?: string,"view_count"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "listings_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listings_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listings_property_id_fkey"
      columns: ["property_id"]
isOneToOne: false
      referencedRelation: "properties"
      referencedColumns: ["id"]
    }
                  ]
                },"messages": {
                  Row: {
                    "body": string,"conversation_id": string,"created_at": string,"id": string,"read_at": string | null,"sender_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"conversation_id": string,"created_at"?: string,"id"?: string,"read_at"?: string | null,"sender_id": string
                  }
                  Update: {
                    "body"?: string,"conversation_id"?: string,"created_at"?: string,"id"?: string,"read_at"?: string | null,"sender_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notification_outbox": {
                  Row: {
                    "attempts": number,"created_at": string,"data": NonNullable<Json>,"id": number,"kind": string,"last_error": string | null,"sent_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"created_at"?: string,"data"?: NonNullable<Json>,"id"?: never,"kind": string,"last_error"?: string | null,"sent_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "attempts"?: number,"created_at"?: string,"data"?: NonNullable<Json>,"id"?: never,"kind"?: string,"last_error"?: string | null,"sent_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_outbox_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notification_outbox_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount_ghs": number,"created_at": string,"days": number,"id": string,"kind": Database["public"]['Enums']["payment_kind"],"listing_id": string | null,"paid_at": string | null,"paystack_reference": string,"raw": Json | null,"status": Database["public"]['Enums']["payment_status"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_ghs": number,"created_at"?: string,"days": number,"id"?: string,"kind": Database["public"]['Enums']["payment_kind"],"listing_id"?: string | null,"paid_at"?: string | null,"paystack_reference": string,"raw"?: Json | null,"status"?: Database["public"]['Enums']["payment_status"],"user_id": string
                  }
                  Update: {
                    "amount_ghs"?: number,"created_at"?: string,"days"?: number,"id"?: string,"kind"?: Database["public"]['Enums']["payment_kind"],"listing_id"?: string | null,"paid_at"?: string | null,"paystack_reference"?: string,"raw"?: Json | null,"status"?: Database["public"]['Enums']["payment_status"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "active_mode": Database["public"]['Enums']["app_mode"],"avatar_path": string | null,"ban_reason": string | null,"banned_at": string | null,"created_at": string,"full_name": string | null,"id": string,"is_verified_landlord": boolean,"listing_cap": number,"phone": string | null,"preferred_language": string,"premium_until": string | null,"roles": (Database["public"]['Enums']["user_role"])[],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active_mode"?: Database["public"]['Enums']["app_mode"],"avatar_path"?: string | null,"ban_reason"?: string | null,"banned_at"?: string | null,"created_at"?: string,"full_name"?: string | null,"id": string,"is_verified_landlord"?: boolean,"listing_cap"?: number,"phone"?: string | null,"preferred_language"?: string,"premium_until"?: string | null,"roles"?: (Database["public"]['Enums']["user_role"])[],"updated_at"?: string
                  }
                  Update: {
                    "active_mode"?: Database["public"]['Enums']["app_mode"],"avatar_path"?: string | null,"ban_reason"?: string | null,"banned_at"?: string | null,"created_at"?: string,"full_name"?: string | null,"id"?: string,"is_verified_landlord"?: boolean,"listing_cap"?: number,"phone"?: string | null,"preferred_language"?: string,"premium_until"?: string | null,"roles"?: (Database["public"]['Enums']["user_role"])[],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"properties": {
                  Row: {
                    "created_at": string,"digital_address": string | null,"district": string | null,"id": string,"landmark": string | null,"location": unknown,"name": string,"owner_id": string,"region": Database["public"]['Enums']["ghana_region"],"review_notes": string | null,"status": Database["public"]['Enums']["review_status"],"town": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"digital_address"?: string | null,"district"?: string | null,"id"?: string,"landmark"?: string | null,"location": unknown,"name": string,"owner_id": string,"region": Database["public"]['Enums']["ghana_region"],"review_notes"?: string | null,"status"?: Database["public"]['Enums']["review_status"],"town": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"digital_address"?: string | null,"district"?: string | null,"id"?: string,"landmark"?: string | null,"location"?: unknown,"name"?: string,"owner_id"?: string,"region"?: Database["public"]['Enums']["ghana_region"],"review_notes"?: string | null,"status"?: Database["public"]['Enums']["review_status"],"town"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "properties_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "properties_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"property_documents": {
                  Row: {
                    "id": string,"kind": Database["public"]['Enums']["property_doc_kind"],"path": string,"property_id": string,"uploaded_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"kind": Database["public"]['Enums']["property_doc_kind"],"path": string,"property_id": string,"uploaded_at"?: string
                  }
                  Update: {
                    "id"?: string,"kind"?: Database["public"]['Enums']["property_doc_kind"],"path"?: string,"property_id"?: string,"uploaded_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "property_documents_property_id_fkey"
      columns: ["property_id"]
isOneToOne: false
      referencedRelation: "properties"
      referencedColumns: ["id"]
    }
                  ]
                },"push_tokens": {
                  Row: {
                    "platform": string,"token": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "platform": string,"token": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "platform"?: string,"token"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_tokens_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "push_tokens_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reports": {
                  Row: {
                    "created_at": string,"details": string | null,"id": string,"listing_id": string | null,"reason": Database["public"]['Enums']["report_reason"],"reported_user_id": string | null,"reporter_id": string,"resolution_notes": string | null,"resolved_at": string | null,"resolved_by": string | null,"status": Database["public"]['Enums']["report_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"details"?: string | null,"id"?: string,"listing_id"?: string | null,"reason": Database["public"]['Enums']["report_reason"],"reported_user_id"?: string | null,"reporter_id": string,"resolution_notes"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: Database["public"]['Enums']["report_status"]
                  }
                  Update: {
                    "created_at"?: string,"details"?: string | null,"id"?: string,"listing_id"?: string | null,"reason"?: Database["public"]['Enums']["report_reason"],"reported_user_id"?: string | null,"reporter_id"?: string,"resolution_notes"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: Database["public"]['Enums']["report_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reported_user_id_fkey"
      columns: ["reported_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reported_user_id_fkey"
      columns: ["reported_user_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"saved_searches": {
                  Row: {
                    "amenities": (string)[],"center": unknown,"created_at": string,"id": string,"last_notified_at": string | null,"max_advance": number | null,"max_rent": number | null,"min_rent": number | null,"name": string,"notify": boolean,"radius_m": number | null,"region": Database["public"]['Enums']["ghana_region"] | null,"types": (Database["public"]['Enums']["property_type"])[],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amenities"?: (string)[],"center"?: unknown,"created_at"?: string,"id"?: string,"last_notified_at"?: string | null,"max_advance"?: number | null,"max_rent"?: number | null,"min_rent"?: number | null,"name": string,"notify"?: boolean,"radius_m"?: number | null,"region"?: Database["public"]['Enums']["ghana_region"] | null,"types"?: (Database["public"]['Enums']["property_type"])[],"user_id": string
                  }
                  Update: {
                    "amenities"?: (string)[],"center"?: unknown,"created_at"?: string,"id"?: string,"last_notified_at"?: string | null,"max_advance"?: number | null,"max_rent"?: number | null,"min_rent"?: number | null,"name"?: string,"notify"?: boolean,"radius_m"?: number | null,"region"?: Database["public"]['Enums']["ghana_region"] | null,"types"?: (Database["public"]['Enums']["property_type"])[],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "saved_searches_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "saved_searches_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"viewings": {
                  Row: {
                    "created_at": string,"id": string,"landlord_id": string,"listing_id": string,"note": string | null,"proposed_for": string,"status": Database["public"]['Enums']["viewing_status"],"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"landlord_id": string,"listing_id": string,"note"?: string | null,"proposed_for": string,"status"?: Database["public"]['Enums']["viewing_status"],"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"landlord_id"?: string,"listing_id"?: string,"note"?: string | null,"proposed_for"?: string,"status"?: Database["public"]['Enums']["viewing_status"],"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "viewings_landlord_id_fkey"
      columns: ["landlord_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "viewings_landlord_id_fkey"
      columns: ["landlord_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "viewings_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "viewings_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "viewings_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "public_profiles": {
                  Row: {
                    "avatar_path": string | null,"created_at": string,"full_name": string | null,"id": string,"is_verified_landlord": boolean
                  }
                  ComputedFields: never
                  Insert: {
                           "avatar_path"?: string | null,"created_at"?: string | null,"full_name"?: string | null,"id"?: string | null,"is_verified_landlord"?: boolean | null
                         }
                        Update: {
                           "avatar_path"?: string | null,"created_at"?: string | null,"full_name"?: string | null,"id"?: string | null,"is_verified_landlord"?: boolean | null
                         }
                        Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "admin_remove_listing":
{ Args: { "p_id": string,"p_notes": string }; Returns: undefined
                           },
"admin_stats":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"apply_identity_result":
{ Args: { "p_auto_approve": boolean,"p_id": string,"p_provider": string,"p_reference": string,"p_result": string,"p_score": number,"p_verified_name": string }; Returns: Database["public"]['Enums']["review_status"]
                           },
"assert_admin":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"complete_payment":
{ Args: { "p_amount_minor": number,"p_raw": Json,"p_reference": string,"p_success": boolean }; Returns: string
                           },
"config_value":
{ Args: { "p_key": string }; Returns: Json
                           },
"enqueue_notification":
{ Args: { "p_data": Json,"p_kind": string,"p_user": string }; Returns: undefined
                           },
"expire_listings":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"fence_candidates":
{ Args: { "p_lat": number,"p_limit"?: number,"p_lng": number,"p_radius_m"?: number }; Returns: {
              "advance_months": number,"bedrooms": number,"cover_photo_path": string,"distance_m": number,"id": string,"is_featured": boolean,"latitude": number,"longitude": number,"rent_ghs": number,"town": string,"type": Database["public"]['Enums']["property_type"]
            }[]
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_full_user":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_premium":
{ Args: { "p_user": string }; Returns: boolean
                           },
"is_trusted_context":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"listing_detail":
{ Args: { "p_id": string }; Returns: Json
                           },
"mark_conversation_read":
{ Args: { "p_conversation_id": string }; Returns: undefined
                           },
"mark_docs_purged":
{ Args: { "p_ids": (string)[] }; Returns: undefined
                           },
"publish_listing":
{ Args: { "p_listing_id": string }; Returns: Database["public"]['Enums']["listing_status"]
                           },
"queue_expiry_reminders":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"record_lead":
{ Args: { "p_kind": Database["public"]['Enums']["lead_kind"],"p_listing_id": string }; Returns: undefined
                           },
"register_push_token":
{ Args: { "p_platform": string,"p_token": string }; Returns: undefined
                           },
"resolve_report":
{ Args: { "p_id": string,"p_notes"?: string,"p_status": Database["public"]['Enums']["report_status"] }; Returns: undefined
                           },
"reveal_contact":
{ Args: { "p_listing_id": string }; Returns: Json
                           },
"review_listing":
{ Args: { "p_approve": boolean,"p_id": string,"p_notes"?: string }; Returns: undefined
                           },
"review_property":
{ Args: { "p_approve": boolean,"p_id": string,"p_notes"?: string }; Returns: undefined
                           },
"review_verification":
{ Args: { "p_approve": boolean,"p_id": string,"p_notes"?: string }; Returns: undefined
                           },
"saved_search_detail":
{ Args: { "p_id": string }; Returns: Json
                           },
"saved_search_matches":
{ Args: { "p_listing_id": string }; Returns: {
              "name": string,"search_id": string,"user_id": string
            }[]
                           },
"search_listings":
{ Args: { "p_amenities"?: (string)[],"p_lat"?: number,"p_limit"?: number,"p_lng"?: number,"p_max_advance"?: number,"p_max_lat"?: number,"p_max_lng"?: number,"p_max_rent"?: number,"p_min_bedrooms"?: number,"p_min_lat"?: number,"p_min_lng"?: number,"p_min_rent"?: number,"p_offset"?: number,"p_radius_m"?: number,"p_region"?: Database["public"]['Enums']["ghana_region"],"p_sort"?: string,"p_types"?: (Database["public"]['Enums']["property_type"])[] }; Returns: {
              "advance_months": number,"amenities": (string)[],"bathrooms": number,"bedrooms": number,"cover_photo_path": string,"deposit_ghs": number,"distance_m": number,"id": string,"is_featured": boolean,"latitude": number,"longitude": number,"owner_verified": boolean,"photo_count": number,"published_at": string,"region": Database["public"]['Enums']["ghana_region"],"rent_ghs": number,"town": string,"type": Database["public"]['Enums']["property_type"]
            }[]
                           },
"set_listing_cap":
{ Args: { "p_cap": number,"p_user_id": string }; Returns: undefined
                           },
"set_user_ban":
{ Args: { "p_banned": boolean,"p_reason"?: string,"p_user_id": string }; Returns: undefined
                           },
"start_conversation":
{ Args: { "p_body": string,"p_listing_id": string }; Returns: string
                           },
"verification_docs_due":
{ Args: Record<PropertyKey, never>; Returns: {
              "id": string,"paths": (string)[]
            }[]
                           }
          }
          Enums: {
            "alert_source": "geofence"|"location"|"saved_search","app_mode": "tenant"|"landlord","ghana_region": "greater_accra"|"ashanti"|"western"|"western_north"|"central"|"eastern"|"volta"|"oti"|"northern"|"savannah"|"north_east"|"upper_east"|"upper_west"|"bono"|"bono_east"|"ahafo","lead_kind": "view"|"contact_reveal"|"call"|"whatsapp"|"chat"|"directions"|"alert_open","listing_status": "draft"|"pending"|"active"|"rented"|"expired"|"removed","payment_kind": "boost"|"premium","payment_status": "pending"|"success"|"failed"|"abandoned","property_doc_kind": "ownership"|"caretaker_authorization","property_type": "single_room"|"single_room_sc"|"chamber_hall"|"chamber_hall_sc"|"apartment"|"house","report_reason": "agent"|"commission"|"scam"|"already_rented"|"wrong_info"|"inappropriate"|"other","report_status": "open"|"actioned"|"dismissed","review_status": "pending"|"approved"|"rejected","user_role": "tenant"|"landlord"|"caretaker"|"admin","verification_kind": "landlord"|"caretaker","viewing_status": "requested"|"confirmed"|"declined"|"cancelled"|"done"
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
            "alert_source": ["geofence", "location", "saved_search"],"app_mode": ["tenant", "landlord"],"ghana_region": ["greater_accra", "ashanti", "western", "western_north", "central", "eastern", "volta", "oti", "northern", "savannah", "north_east", "upper_east", "upper_west", "bono", "bono_east", "ahafo"],"lead_kind": ["view", "contact_reveal", "call", "whatsapp", "chat", "directions", "alert_open"],"listing_status": ["draft", "pending", "active", "rented", "expired", "removed"],"payment_kind": ["boost", "premium"],"payment_status": ["pending", "success", "failed", "abandoned"],"property_doc_kind": ["ownership", "caretaker_authorization"],"property_type": ["single_room", "single_room_sc", "chamber_hall", "chamber_hall_sc", "apartment", "house"],"report_reason": ["agent", "commission", "scam", "already_rented", "wrong_info", "inappropriate", "other"],"report_status": ["open", "actioned", "dismissed"],"review_status": ["pending", "approved", "rejected"],"user_role": ["tenant", "landlord", "caretaker", "admin"],"verification_kind": ["landlord", "caretaker"],"viewing_status": ["requested", "confirmed", "declined", "cancelled", "done"]
          }
        }
} as const
