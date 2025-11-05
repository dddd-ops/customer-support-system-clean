import { NextRequest, NextResponse } from 'next/server';

const AUTH_SERVICE_URL = process.env.AUTH_SERVICE_URL || 'http://localhost:3001';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const ticketNumber = searchParams.get('ticket_number');
    const email = searchParams.get('email');

    if (!ticketNumber || !email) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'チケット番号とメールアドレスが必要です' 
        },
        { status: 400 }
      );
    }

    // auth-serviceの顧客向けチケット状況確認APIを呼び出し
    const response = await fetch(
      `${AUTH_SERVICE_URL}/api/customer/tickets/status?ticket_number=${encodeURIComponent(ticketNumber)}&email=${encodeURIComponent(email)}`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      if (response.status === 404) {
        return NextResponse.json(
          { 
            success: false, 
            error: 'チケットが見つかりません' 
          },
          { status: 404 }
        );
      }
      
      const errorData = await response.json();
      return NextResponse.json(
        { 
          success: false, 
          error: errorData.error || 'チケット情報の取得に失敗しました' 
        },
        { status: response.status }
      );
    }

    const result = await response.json();
    
    return NextResponse.json({
      success: true,
      data: result.data
    });

  } catch (error) {
    console.error('Ticket status check error:', error);
    return NextResponse.json(
      { 
        success: false, 
        error: 'サーバーエラーが発生しました' 
      },
      { status: 500 }
    );
  }
}
