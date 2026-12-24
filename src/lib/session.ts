import {cookies,headers} from 'next/headers';
import {createHash,randomBytes,scrypt,timingSafeEqual} from 'node:crypto';
import {prisma} from './prisma';

const cookie='stockai_session';
const digest=(s:string)=>createHash('sha256').update(s).digest('hex');
const lifetime=7*86400;
export function safeMutation(h:Headers){
  const site=h.get('sec-fetch-site');
  return (!site || site==='same-origin') && h.get('content-type')?.split(';')[0]==='application/json';
}
async function requestToken(){
  // An explicit tab session must never silently downgrade to a different cookie.
  return (await headers()).get('x-stockai-session') ?? (await cookies()).get(cookie)?.value;
}
export async function currentUser(write=false){
  if(write && !safeMutation(await headers()))return null;
  const token=await requestToken();
  if(!token)return null;
  const session=await prisma.session.findUnique({where:{digest:digest(token)},select:{expiresAt:true,user:{select:{id:true,name:true,email:true,theme:true,priceAlerts:true,riskPreference:true,experience:true,emailVerified:true,emailAlerts:true}}}});
  return session && session.expiresAt>new Date()?session.user:null;
}
export async function endSession(){
  const jar=await cookies();
  const token=await requestToken();
  if(token)await prisma.session.deleteMany({where:{digest:digest(token)}});
  jar.delete(cookie);
}
export async function issueSession(userId:string,tabOnly=false){
  if(!tabOnly)await endSession();
  const token=randomBytes(32).toString('hex');
  await prisma.session.deleteMany({where:{expiresAt:{lte:new Date()}}});
  await prisma.session.create({data:{userId,digest:digest(token),expiresAt:new Date(Date.now()+(tabOnly?3600:lifetime)*1000)}});
  if(tabOnly)return token;
  (await cookies()).set(cookie,token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:lifetime});
}
function derive(password:string,salt:string){
  return new Promise<Buffer>((resolve,reject)=>scrypt(password,salt,64,{N:131072,r:8,p:1,maxmem:192*1024*1024},(err,key)=>err?reject(err):resolve(key)));
}
export async function hashPassword(password:string){
  const salt=randomBytes(16).toString('hex');
  return ['scrypt',salt,(await derive(password,salt)).toString('hex')].join('$');
}
export async function verify(password:string,stored?:string|null){
  const [scheme,salt,hash]=(stored||'').split('$');
  const actual=await derive(password,salt||'missing');
  return scheme==='scrypt' && hash?.length===128 && timingSafeEqual(actual,Buffer.from(hash,'hex'));
}
export const denied=()=>Response.json({error:'Please sign in again.'},{status:401});
