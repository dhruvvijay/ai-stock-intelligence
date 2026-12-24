import {z} from 'zod';
import {prisma} from '@/lib/prisma';
import {currentUser,denied,endSession,hashPassword,issueSession,safeMutation,verify} from '@/lib/session';

const name=z.string().trim().min(1).max(70);
const password=z.string().min(10).max(128);
const login=z.object({email:z.string().trim().email().max(254).toLowerCase(),password});
const preferences=z.object({experience:z.enum(['beginner','intermediate','advanced']),emailAlerts:z.boolean(),name,theme:z.enum(['dark','light']),priceAlerts:z.boolean(),riskPreference:z.enum(['conservative','moderate','aggressive'])}).partial().strict();
const error=(message:string,status=400)=>Response.json({error:message},{status});
const ok=()=>Response.json({success:true});
const attempts=new Map<string,number[]>();
function limited(key:string,max:number){
  const now=Date.now();
  const recent=(attempts.get(key)||[]).filter(t=>now-t<600000);
  if(recent.length>=max)return true;
  attempts.set(key,[...recent,now]);
  return false;
}
export async function GET(){
  const user=await currentUser();
  return user?Response.json(user,{headers:{'Cache-Control':'private, no-store'}}):denied();
}
export async function POST(request:Request){
  if(!safeMutation(request.headers))return error('Invalid request',403);
  const body=await request.json().catch(()=>null);
  if(body?.action==='logout'){await endSession();return ok()}
  if(body?.action==='preferences'||body?.action==='password'){
    const user=await currentUser(true);
    if(!user)return denied();
    if(body.action==='preferences'){
      const parsed=preferences.safeParse(body.data);
      if(!parsed.success)return error('Check your settings.');
      await prisma.user.update({where:{id:user.id},data:parsed.data});
    }else{
      if(!password.safeParse(body.password).success||!password.safeParse(body.current).success)return error('Use 10–128 characters.');
      if(limited(user.id,8))return error('Try again in 10 minutes.',429);
      const row=await prisma.user.findUniqueOrThrow({where:{id:user.id}});
      if(!await verify(body.current,row.password))return error('Current password is incorrect.');
      const hash=await hashPassword(body.password);
      await prisma.$transaction([
        prisma.user.update({where:{id:user.id,password:row.password},data:{password:hash}}),
        prisma.session.deleteMany({where:{userId:user.id}}),prisma.challenge.deleteMany({where:{userId:user.id}})
      ]);
      await endSession();
    }
    return ok();
  }
  const parsed=login.safeParse(body);
  if(!parsed.success||!['register','login'].includes(body.action))return error('Enter a valid email and a password of 10–128 characters.');
  const {email,password:secret}=parsed.data;
  if(limited('all',150)||limited(email,10))return error('Too many attempts. Try again in 10 minutes.',429);
  let id:string;
  if(body.action==='register'){
    const display=name.safeParse(body.name);
    if(!display.success)return error('Enter your name.');
    try{
      const user=await prisma.user.create({data:{name:display.data,email,password:await hashPassword(secret),watchlists:{create:{name:'My Watchlist'}}}});
      id=user.id;
    }catch(e){
      if((e as {code?:string}).code==='P2002')return error('This email is already registered. Sign in instead.',409);
      throw e;
    }
  }else{
    const user=await prisma.user.findUnique({where:{email}});
    const valid=await verify(secret,user?.password);
    if(!user||!valid)return error('Email or password is incorrect.',401);
    id=user.id;
  }
  // Only a fresh password check can issue a tab token, never an existing cookie.
  const tabOnly=body.action==='login' && body.tabOnly===true;
  const tabToken=await issueSession(id,tabOnly);
  return Response.json({success:true,id,tabToken},{headers:{'Cache-Control':'no-store'}});
}
