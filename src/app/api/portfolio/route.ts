import {currentUser,denied} from '@/lib/session';
// ═══ PORTFOLIO CRUD API ═══
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';



export async function GET() {
  const USER_ID=(await currentUser())?.id;
  if(!USER_ID)return denied();
  try {
    const holdings = await prisma.portfolioHolding.findMany({
      where: { userId: USER_ID },
      include: {
        stock: {
          select: {
            symbol: true, name: true, sector: true, currentPrice: true,
            change: true, changePercent: true, marketCap: true, pe: true,
            dayHigh: true, dayLow: true,
          },
        },
      },
      orderBy: { boughtAt: 'desc' },
    });

    // Calculate portfolio metrics
    let totalInvested = 0;
    let totalCurrent = 0;
    const sectorAlloc: Record<string, number> = {};

    const enriched = holdings.map(h => {
      const invested = h.quantity * h.avgPrice;
      const current = h.quantity * h.stock.currentPrice;
      const pnl = current - invested;
      const pnlPercent = (pnl / invested) * 100;
      totalInvested += invested;
      totalCurrent += current;
      sectorAlloc[h.stock.sector] = (sectorAlloc[h.stock.sector] || 0) + current;

      return {
        id: h.id,
        stock: h.stock,
        quantity: h.quantity,
        avgPrice: h.avgPrice,
        invested: +invested.toFixed(2),
        currentValue: +current.toFixed(2),
        pnl: +pnl.toFixed(2),
        pnlPercent: +pnlPercent.toFixed(2),
        boughtAt: h.boughtAt,
        notes: h.notes,
      };
    });

    const totalPnl = totalCurrent - totalInvested;
    const sectorDistribution = Object.entries(sectorAlloc).map(([sector, value]) => ({
      sector,
      value: +value.toFixed(2),
      percentage: +((value / totalCurrent) * 100).toFixed(1),
    }));

    return NextResponse.json({
      holdings: enriched,
      trades: await prisma.trade.findMany({where:{userId:USER_ID},orderBy:{createdAt:"desc"}}),
      summary: {
        totalInvested: +totalInvested.toFixed(2),
        currentValue: +totalCurrent.toFixed(2),
        totalPnl: +totalPnl.toFixed(2),
        totalPnlPercent: totalInvested > 0 ? +((totalPnl / totalInvested) * 100).toFixed(2) : 0,
        holdingsCount: holdings.length,
      },
      sectorDistribution,
    });
  } catch (error) {
    console.error('Portfolio GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch portfolio' }, { status: 500 });
  }
}

import {z} from 'zod';

const amount=z.number().positive().max(1e9);
const quantity=z.number().int().positive().max(1e9);
const notes=z.string().max(500).optional();
const order=z.object({symbol:z.string().trim().min(1).max(40).toUpperCase(),quantity,avgPrice:amount,notes,action:z.enum(['buy','sell']).default('buy')});
const correction=z.object({id:z.string().min(1),quantity:quantity.optional(),avgPrice:amount.optional(),notes});
const fail=(error:string,status=400)=>Response.json({error},{status});

export async function POST(request:NextRequest){
  const userId=(await currentUser(true))?.id;
  if(!userId)return denied();
  const input=order.safeParse(await request.json().catch(()=>null));
  if(!input.success)return fail('Enter a symbol, a positive whole quantity and a positive price.');
  const {symbol,quantity:qty,avgPrice:price,notes,action}=input.data;
  const stock=await prisma.stock.findUnique({where:{symbol}});
  if(!stock)return fail('Stock not found',404);
  return prisma.$transaction(async tx=>{
    const stockId=stock.id;
    const previous=await tx.portfolioHolding.findUnique({where:{userId_stockId:{userId,stockId}}});
    const count=previous?.quantity??0;
    const total=count+(action==='buy'?qty:-qty);
    if(total<0)return fail('Sale exceeds your holdings.');
    if(total>1e9)return fail('Quantity exceeds the supported range.');
    const cost=previous?.avgPrice??0;
    const realized=action==='sell'?Number(((price-cost)*qty).toFixed(2)):null;
    const avgPrice=action==='sell'?cost:(cost*count+price*qty)/total;
    const holding=total===0?null:await tx.portfolioHolding.upsert({
      where:{userId_stockId:{userId,stockId}},
      create:{userId,stockId,quantity:total,avgPrice,notes},
      update:{quantity:total,avgPrice,notes}
    });
    if(total===0)await tx.portfolioHolding.deleteMany({where:{userId,stockId}});
    await tx.trade.create({data:{userId,symbol,action,quantity:qty,price,realized}});
    return Response.json({holding,realized,action},{status:201});
  });
}

async function amend(request:NextRequest,remove:boolean){
  const userId=(await currentUser(true))?.id;
  if(!userId)return denied();
  const input=correction.safeParse(remove?{id:request.nextUrl.searchParams.get('id')}:await request.json().catch(()=>null));
  if(!input.success)return fail('Check the holding, quantity and price.');
  const {id,...data}=input.data;
  return prisma.$transaction(async tx=>{
    const row=await tx.portfolioHolding.findFirst({where:{id,userId},include:{stock:true}});
    if(!row)return fail('Holding not found',404);
    const holding=remove?await tx.portfolioHolding.delete({where:{id,userId}}):await tx.portfolioHolding.update({where:{id,userId},data});
    await tx.trade.create({data:{userId,symbol:row.stock.symbol,quantity:holding.quantity,price:holding.avgPrice,action:remove?'remove':'correction'}});
    return Response.json({success:true,holding});
  });
}
export async function PUT(request:NextRequest){return amend(request,false)}
export async function DELETE(request:NextRequest){return amend(request,true)}
