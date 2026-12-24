import {currentUser,denied} from '@/lib/session';
// ═══ BOOKMARKS CRUD API ═══
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';



export async function GET(request: NextRequest) {
  const USER_ID=(await currentUser())?.id;
  if(!USER_ID)return denied();
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || '';

    const where: Record<string, unknown> = { userId: USER_ID };
    if (type) where.type = type;

    const bookmarks = await prisma.bookmark.findMany({
      where,
      include: {
        stock: { select: { id: true, symbol: true, name: true, sector: true, currentPrice: true, change: true, changePercent: true, marketCap: true } },
        fund: { select: { id: true, name: true, category: true, subCategory: true, nav: true, return1Y: true, rating: true } },
        news: { select: { id: true, title: true, summary: true, source: true, publishedAt: true, aiSentiment: true } },
        module: { select: { id: true, title: true, description: true, icon: true, difficulty: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ bookmarks });
  } catch (error) {
    console.error('Bookmarks GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch bookmarks' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const USER_ID=(await currentUser(true))?.id;
  if(!USER_ID)return denied();
  try {
    const body = await request.json();
    const { action, type, stockSymbol, fundId, newsId, moduleId } = body;

    if (action === 'remove' && typeof body.bookmarkId === 'string' && body.bookmarkId) {
      await prisma.bookmark.deleteMany({where:{userId:USER_ID,id:body.bookmarkId}});
      return NextResponse.json({success:true});
    }
    const target = type === 'stock' ? stockSymbol : type === 'fund' ? fundId : type === 'news' ? newsId : type === 'module' ? moduleId : null;
    if (typeof target !== 'string' || !target.trim() || !['add','remove'].includes(action))
      return NextResponse.json({error:'Invalid bookmark'}, {status:400});
    const record = type === 'stock' ? await prisma.stock.findUnique({where:{symbol:target.toUpperCase()}})
      : type === 'fund' ? await prisma.mutualFund.findUnique({where:{id:target}})
      : type === 'news' ? await prisma.newsArticle.findUnique({where:{id:target}})
      : await prisma.learningModule.findUnique({where:{id:target}});
    if (!record) return NextResponse.json({error:'Item unavailable'}, {status:404});
    const key = {userId: USER_ID, type, ...(type === 'stock' ? {stockId:record.id} :
      type === 'fund' ? {fundId:record.id} : type === 'news' ? {newsId:record.id} : {moduleId:record.id})};
    if (action === 'remove') {
      await prisma.bookmark.deleteMany({where:key});
      return NextResponse.json({success:true});
    }
    const bookmark = await prisma.$transaction(async tx =>
      (await tx.bookmark.findFirst({where:key})) ?? tx.bookmark.create({data:key}));
    return NextResponse.json({bookmark}, {status:201});
  } catch (error) {
    console.error('Bookmark update failed', error);
    return NextResponse.json({error:'Could not save bookmark'}, {status:500});
  }
}
