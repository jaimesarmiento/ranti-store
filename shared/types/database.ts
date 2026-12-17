// Database types in the `supabase gen types typescript` format.
// Once the Supabase project exists, regenerate them with:
//   pnpm db:types
// (hand-written from the supabase/migrations/*.sql files)

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

type Timestamps = { created_at: string }

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: { id: string, full_name: string | null, role: 'customer' | 'admin' | 'demo_admin' } & Timestamps
        Insert: { id: string, full_name?: string | null, role?: 'customer' | 'admin' | 'demo_admin', created_at?: string }
        Update: { full_name?: string | null }
        Relationships: []
      }
      categories: {
        Row: { id: number, slug: string, name: string, description: string | null, sort_order: number, image_url: string | null }
        Insert: { slug: string, name: string, description?: string | null, sort_order?: number, image_url?: string | null }
        Update: { slug?: string, name?: string, description?: string | null, sort_order?: number, image_url?: string | null }
        Relationships: []
      }
      brands: {
        Row: { id: number, slug: string, name: string }
        Insert: { slug: string, name: string }
        Update: { slug?: string, name?: string }
        Relationships: []
      }
      products: {
        Row: {
          id: number
          slug: string
          name: string
          description: string | null
          category_id: number | null
          brand_id: number | null
          price_cents: number
          compare_at_cents: number | null
          stock: number
          specs: Json
          images: string[]
          is_published: boolean
          weight_grams: number
          created_at: string
          updated_at: string
        }
        Insert: {
          slug: string
          name: string
          description?: string | null
          category_id?: number | null
          brand_id?: number | null
          price_cents: number
          compare_at_cents?: number | null
          stock?: number
          specs?: Json
          images?: string[]
          is_published?: boolean
          weight_grams?: number
        }
        Update: Partial<Database['public']['Tables']['products']['Insert']>
        Relationships: [
          { foreignKeyName: 'products_category_id_fkey', columns: ['category_id'], isOneToOne: false, referencedRelation: 'categories', referencedColumns: ['id'] },
          { foreignKeyName: 'products_brand_id_fkey', columns: ['brand_id'], isOneToOne: false, referencedRelation: 'brands', referencedColumns: ['id'] },
        ]
      }
      banners: {
        Row: {
          id: number
          title: string
          subtitle: string | null
          image_url: string | null
          image_alt: string | null
          link: string | null
          is_active: boolean
          sort_order: number
          placement: 'hero' | 'promo'
          eyebrow: string | null
        }
        Insert: {
          title: string
          subtitle?: string | null
          image_url?: string | null
          image_alt?: string | null
          link?: string | null
          is_active?: boolean
          sort_order?: number
          placement?: 'hero' | 'promo'
          eyebrow?: string | null
        }
        Update: Partial<Database['public']['Tables']['banners']['Insert']>
        Relationships: []
      }
      contact_messages: {
        Row: {
          id: number
          name: string
          email: string
          phone: string | null
          subject: 'ventas' | 'pedido' | 'garantia' | 'otro'
          message: string
          status: 'nuevo' | 'leido' | 'respondido'
          created_at: string
        }
        Insert: {
          name: string
          email: string
          phone?: string | null
          subject: 'ventas' | 'pedido' | 'garantia' | 'otro'
          message: string
        }
        Update: { status?: 'nuevo' | 'leido' | 'respondido' }
        Relationships: []
      }
      complaints: {
        Row: {
          id: number
          code: string
          consumer_name: string
          document_type: 'DNI' | 'CE' | 'PASAPORTE' | 'RUC'
          document_number: string
          address: string
          phone: string | null
          email: string
          guardian_name: string | null
          item_type: 'producto' | 'servicio'
          item_description: string
          order_reference: string | null
          claimed_amount_cents: number | null
          claim_type: 'reclamo' | 'queja'
          detail: string
          consumer_request: string
          status: 'recibido' | 'en_revision' | 'respondido'
          provider_response: string | null
          responded_at: string | null
          created_at: string
        }
        Insert: {
          consumer_name: string
          document_type: 'DNI' | 'CE' | 'PASAPORTE' | 'RUC'
          document_number: string
          address: string
          phone?: string | null
          email: string
          guardian_name?: string | null
          item_type: 'producto' | 'servicio'
          item_description: string
          order_reference?: string | null
          claimed_amount_cents?: number | null
          claim_type: 'reclamo' | 'queja'
          detail: string
          consumer_request: string
        }
        Update: {
          status?: 'recibido' | 'en_revision' | 'respondido'
          provider_response?: string | null
          responded_at?: string | null
        }
        Relationships: []
      }
      faqs: {
        Row: { id: number, category: string, question: string, answer: string, sort_order: number, is_published: boolean }
        Insert: { category: string, question: string, answer: string, sort_order?: number, is_published?: boolean }
        Update: { category?: string, question?: string, answer?: string, sort_order?: number, is_published?: boolean }
        Relationships: []
      }
      shipping_zones: {
        Row: { id: number, name: string, base_cents: number, extra_kg_cents: number, min_days: number, max_days: number }
        Insert: { name: string, base_cents: number, extra_kg_cents: number, min_days: number, max_days: number }
        Update: { name?: string, base_cents?: number, extra_kg_cents?: number, min_days?: number, max_days?: number }
        Relationships: []
      }
      shipping_departments: {
        Row: { name: string, zone_id: number }
        Insert: never
        Update: { zone_id?: number }
        Relationships: [
          { foreignKeyName: 'shipping_departments_zone_id_fkey', columns: ['zone_id'], isOneToOne: false, referencedRelation: 'shipping_zones', referencedColumns: ['id'] },
        ]
      }
      shipping_settings: {
        Row: { id: boolean, free_from_cents: number | null }
        Insert: never
        Update: { free_from_cents?: number | null }
        Relationships: []
      }
      assistant_settings: {
        Row: { id: boolean, daily_limit: number }
        Insert: never
        Update: { daily_limit?: number }
        Relationships: []
      }
      assistant_usage: {
        Row: { day: string, visitor: string, answers: number }
        Insert: { day: string, visitor: string, answers?: number }
        Update: { answers?: number }
        Relationships: []
      }
      stock_alerts: {
        Row: { id: number, product_id: number, email: string, created_at: string, notified_at: string | null }
        Insert: { product_id: number, email: string, created_at?: string, notified_at?: string | null }
        Update: { created_at?: string, notified_at?: string | null }
        Relationships: [
          { foreignKeyName: 'stock_alerts_product_id_fkey', columns: ['product_id'], isOneToOne: false, referencedRelation: 'products', referencedColumns: ['id'] },
        ]
      }
      low_stock_notices: {
        Row: { product_id: number, notified_at: string }
        Insert: { product_id: number, notified_at?: string }
        Update: { notified_at?: string }
        Relationships: [
          { foreignKeyName: 'low_stock_notices_product_id_fkey', columns: ['product_id'], isOneToOne: true, referencedRelation: 'products', referencedColumns: ['id'] },
        ]
      }
      newsletter_subscribers: {
        Row: { id: number, email: string, created_at: string }
        Insert: { email: string }
        Update: never
        Relationships: []
      }
      orders: {
        Row: {
          id: string
          number: number
          user_id: string | null
          email: string
          customer_name: string | null
          phone: string | null
          business_name: string | null
          status: 'pending' | 'paid' | 'shipped' | 'delivered' | 'cancelled' | 'refunded'
          document_type: 'boleta' | 'factura'
          document_number: string | null
          shipping_address: Json
          subtotal_cents: number
          shipping_cents: number
          total_cents: number
          payment_provider: string | null
          payment_reference: string | null
          status_changed_at: string | null
          stock_reserved: boolean
          payment_state: 'processing' | 'in_review' | 'rejected' | 'approved' | 'refunded' | null
          payment_attempts: number
          payment_started_at: string | null
          /** md5 of the lowercase email: id of the customers view */
          customer_key: string
          created_at: string
        }
        Insert: never
        // The browser may only update "status" (column grant); payment_* is for the server
        Update: Partial<Pick<Database['public']['Tables']['orders']['Row'], 'status' | 'payment_provider' | 'payment_reference' | 'payment_state' | 'payment_attempts' | 'payment_started_at'>>
        Relationships: []
      }
      order_items: {
        Row: {
          id: number
          order_id: string
          product_id: number | null
          product_name: string
          unit_price_cents: number
          quantity: number
        }
        Insert: never
        Update: never
        Relationships: [
          { foreignKeyName: 'order_items_order_id_fkey', columns: ['order_id'], isOneToOne: false, referencedRelation: 'orders', referencedColumns: ['id'] },
          { foreignKeyName: 'order_items_product_id_fkey', columns: ['product_id'], isOneToOne: false, referencedRelation: 'products', referencedColumns: ['id'] },
        ]
      }
    }
    Views: {
      customers: {
        Row: {
          id: string
          email: string
          name: string | null
          phone: string | null
          departamento: string | null
          orders_count: number
          paid_orders_count: number
          spent_cents: number
          first_order_at: string
          last_order_at: string
        }
        Relationships: []
      }
    }
    Functions: {
      is_admin: { Args: Record<string, never>, Returns: boolean }
      is_staff: { Args: Record<string, never>, Returns: boolean }
      assistant_take_answer: { Args: { p_visitor: string, p_per_visitor: number }, Returns: 'ok' | 'store_limit' | 'visitor_limit' }
      assistant_return_answer: { Args: { p_visitor: string }, Returns: undefined }
      assistant_answers_today: { Args: Record<string, never>, Returns: number | null }
      admin_kpis: {
        Args: { days?: number }
        Returns: { revenue_cents: number, orders_count: number, avg_ticket_cents: number, customers_count: number }[]
      }
      admin_kpis_previous: {
        Args: { days?: number }
        Returns: { revenue_cents: number, orders_count: number, avg_ticket_cents: number, customers_count: number }[]
      }
      admin_sales_by_day: {
        Args: { days?: number }
        Returns: { day: string, revenue_cents: number, orders_count: number }[]
      }
      create_order: {
        Args: { p_order: Json, p_items: Json }
        Returns: { order_id: string, subtotal_cents: number, shipping_cents: number, total_cents: number }[]
      }
      admin_top_products: {
        Args: { days?: number, max_rows?: number }
        Returns: { product_name: string, units: number, revenue_cents: number }[]
      }
    }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}

export type Tables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Row']
