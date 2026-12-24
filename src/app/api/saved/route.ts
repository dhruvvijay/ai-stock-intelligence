import {currentUser,denied} from '@/lib/session';
import {prisma} from '@/lib/prisma';
import {z} from 'zod';

const kind=z.enum(['sip','risk','screen','research','plan','headline']);
const invalid=()=>Response.json({error:'Invalid saved item'},{status:400});
export async function GET(req:Request){
  const userId=(await currentUser())?.id;
  if(!userId)return denied();
  const key=kind.safeParse(new URL(req.url).searchParams.get('kind'));
  if(!key.success)return invalid();
  const items=await prisma.savedItem.findMany({where:{userId,kind:key.data},orderBy:{createdAt:'desc'}});
  return Response.json(items.map(i=>({...i,payload:JSON.parse(i.payload)})));
}
export async function POST(req:Request){
  const userId=(await currentUser(true))?.id;
  if(!userId)return denied();
  const parsed=z.object({kind,label:z.string().trim().min(1).max(90),payload:z.record(z.string(),z.json())}).safeParse(await req.json().catch(()=>null));
  if(!parsed.success)return invalid();
  const payload=JSON.stringify(parsed.data.payload);
  if(payload.length>10000)return invalid();
  const item=await prisma.savedItem.create({data:{...parsed.data,userId,payload}});
  return Response.json({id:item.id});
}
export async function DELETE(req:Request){
  const userId=(await currentUser(true))?.id;
  if(!userId)return denied();
  const id=new URL(req.url).searchParams.get('id');
  if(!id)return invalid();
  await prisma.savedItem.deleteMany({where:{userId,id}});
  return Response.json({success:true});
}
