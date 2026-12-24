import {prisma} from '@/lib/prisma';
import {currentUser,denied} from '@/lib/session';
import {evaluate} from '@/lib/alerts';
import {z} from 'zod';
export async function GET(){
  const user=await currentUser();
  if(!user)return denied();
  const alerts=await prisma.priceAlert.findMany({where:{userId:user.id},include:{stock:{select:{symbol:true,currentPrice:true}}},orderBy:{createdAt:'desc'}});
  return Response.json({enabled:user.priceAlerts,alerts});
}
export async function POST(req:Request){
  const userId=(await currentUser(true))?.id;
  if(!userId)return denied();
  const body=await req.json().catch(()=>null);
  if(body?.action!=='check'){
    const result=z.object({symbol:z.string().trim().toUpperCase(),target:z.number().positive().max(1e9),direction:z.enum(['above','below'])}).safeParse(body);
    if(!result.success)return Response.json({error:'Check the target and symbol'},{status:400});
    const {symbol,target,direction}=result.data;
    if(await prisma.priceAlert.count({where:{userId,triggeredAt:null}})>=30)return Response.json({error:'At most 30 active alerts'},{status:400});
    const stock=await prisma.stock.findUnique({where:{symbol}});
    if(!stock)return Response.json({error:'Unknown symbol'},{status:404});
    await prisma.priceAlert.create({data:{userId,stockId:stock.id,direction,target,provider:body.provider===true}});
  }
  await evaluate(userId);
  return Response.json({success:true});
}
export async function DELETE(req:Request){
  const userId=(await currentUser(true))?.id;
  if(!userId)return denied();
  const id=new URL(req.url).searchParams.get('id');
  if(!id)return Response.json({error:'Missing alert ID'},{status:400});
  await prisma.priceAlert.deleteMany({where:{id,userId}});
  return Response.json({success:true});
}
