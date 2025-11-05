// ============================================
// チケット関連型定義
// ============================================

export type TicketStatus = 'open' | 'in_progress' | 'pending_customer' | 'resolved' | 'closed';
export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';
export type ResponseType = 'human' | 'ai_auto' | 'ai_assisted';

export interface CreateTicketRequest {
  title: string;
  content: string;
  category_id?: number;
  priority?: TicketPriority;
  tags?: string[];
  attachments?: Array<{
    filename: string;
    content_type: string;
    size: number;
    data: string; // Base64
  }>;
  metadata?: Record<string, any>;
}

export interface UpdateTicketRequest {
  title?: string;
  content?: string;
  status?: TicketStatus;
  priority?: TicketPriority;
  assigned_to?: number | null;
  category_id?: number;
  tags?: string[];
}

export interface CreateResponseRequest {
  content: string;
  content_type?: 'text' | 'html' | 'markdown';
  is_internal?: boolean;
  is_solution?: boolean;
  parent_id?: number;
  attachments?: Array<{
    filename: string;
    content_type: string;
    size: number;
    data: string; // Base64
  }>;
}

export interface TicketAttachment {
  id: number;
  filename: string;
  content_type: string;
  size: number;
  url: string;
  uploaded_at: string;
}


