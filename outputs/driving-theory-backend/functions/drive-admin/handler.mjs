const fault=(code,status=400)=>Object.assign(new Error(code),{code,status});
const unwrap=result=>{if(result.error)throw fault('BACKEND_ERROR',500);return result.data};
const managedStudent=u=>u?.app_metadata?.drive_managed===true&&u.app_metadata.drive_role==='student';
const protectedUser=u=>u.app_metadata?.drive_protected===true||['student1','seanadmin'].includes(String(u.app_metadata?.drive_username||'').toLowerCase());
const publicUser=u=>({id:u.id,username:u.app_metadata.drive_username,displayName:u.user_metadata?.display_name||u.app_metadata.drive_username,role:u.app_metadata.drive_role,protected:protectedUser(u),createdAt:Date.parse(u.created_at),lastLoginAt:u.last_sign_in_at?Date.parse(u.last_sign_in_at):null});
const passwordValid=p=>typeof p==='string'&&p.length>=8&&p.length<=128;
export function createAdminHandler({client,allowedOrigins=['https://drive-theory-practice.vercel.app'],usernameDomain='students.drive-theory.invalid',now=Date.now}){
 return async request=>{
  const origin=request.headers.get('origin'),headers={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin'};
  if(origin&&allowedOrigins.includes(origin))headers['Access-Control-Allow-Origin']=origin;
  const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
  try{
   if(origin&&!allowedOrigins.includes(origin))throw fault('ORIGIN_NOT_ALLOWED',403);
   if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type'}});
   if(request.method!=='POST')throw fault('METHOD_NOT_ALLOWED',405);
   const token=request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
   if(!token)throw fault('AUTH_REQUIRED',401);
   const auth=await client.auth.getUser(token),actor=auth.data?.user;
   if(auth.error||!actor||actor.is_anonymous===true)throw fault('AUTH_REQUIRED',401);
   // Never authorize from user_metadata or a role supplied in the request body.
   if(actor.app_metadata?.drive_managed!==true||actor.app_metadata?.drive_role!=='admin')throw fault('ADMIN_REQUIRED',403);
   const raw=await request.text();if(raw.length>16384)throw fault('REQUEST_TOO_LARGE',413);
   let body;try{body=JSON.parse(raw)}catch{throw fault('INVALID_REQUEST')}
   if(!body||typeof body!=='object'||Array.isArray(body))throw fault('INVALID_REQUEST');
   const record=async(action,user)=>{unwrap(await client.from('drive_admin_audit').insert({actor_id:actor.id,actor:actor.app_metadata.drive_username||'Admin',user_id:user.id,username:user.app_metadata.drive_username,action,at:now()}))};
   const target=async()=>{if(typeof body.userId!=='string'||!/^[0-9a-f-]{36}$/i.test(body.userId))throw fault('NOT_FOUND',404);const result=await client.auth.admin.getUserById(body.userId);if(result.error||!managedStudent(result.data?.user))throw fault('NOT_FOUND',404);return result.data.user};
   if(body.action==='list'){
    let users=[];
    for(let page=1;;page++){const data=unwrap(await client.auth.admin.listUsers({page,perPage:1000}));users.push(...data.users.filter(managedStudent));if(data.users.length<1000)break;if(page>=100)throw fault('TOO_MANY_USERS',413)}
    const stats=new Map(),profiles=new Map();
    for(let start=0;start<users.length;start+=100){const ids=users.slice(start,start+100).map(u=>u.id);for(const s of unwrap(await client.rpc('drive_admin_student_stats',{p_user_ids:ids}))||[])stats.set(s.user_id,s);for(const p of unwrap(await client.from('profiles').select('user_id,display_name').in('user_id',ids))||[])profiles.set(p.user_id,p.display_name)}
    const students=users.map(u=>{const user=publicUser(u),s=stats.get(u.id)||{};return{...user,displayName:profiles.get(u.id)||user.displayName,stats:{activities:Number(s.activities||0),tests:Number(s.tests||0),accuracy:Number(s.total)?Math.round(Number(s.correct)*100/Number(s.total)):null,lastActiveAt:Math.max(Number(s.last_active_at)||0,user.lastLoginAt||0)||null}}});
    const audit=unwrap(await client.from('drive_admin_audit').select('id,actor,username,action,at').order('at',{ascending:false}).limit(100));
    return reply({students,audit});
   }
   if(body.action==='activity'){
    const user=await target(),offset=Number(body.offset||0);if(!Number.isInteger(offset)||offset<0||offset>1000000)throw fault('INVALID_OFFSET');
    const attempts=await client.from('attempts').select('payload',{count:'exact'}).eq('user_id',user.id).order('finished_at',{ascending:false}).order('attempt_id',{ascending:true}).range(offset,offset+49);unwrap(attempts);
    const lessons=unwrap(await client.from('lesson_progress').select('*').eq('user_id',user.id));
    const active=unwrap(await client.from('active_attempt').select('payload').eq('user_id',user.id).maybeSingle());
    const history=attempts.data.map(row=>({...row.payload,ownerId:user.id}));
    return reply({history,total:attempts.count,nextOffset:offset+history.length<attempts.count?offset+history.length:null,active:active?.payload||null,lessonProgress:lessons.map(l=>({ownerId:user.id,lessonId:l.lesson_id,contentVersion:l.content_version,completedStepIds:l.completed_step_ids,startedAt:l.started_at,updatedAt:l.updated_at,completedAt:l.completed_at}))});
   }
   if(body.action==='create'){
    const username=String(body.username||'').trim(),displayName=String(body.displayName||username).trim();
    if(!/^[A-Za-z][A-Za-z0-9_-]{2,31}$/.test(username)||!displayName||displayName.length>80)throw fault('INVALID_USERNAME');
    if(!passwordValid(body.password))throw fault('INVALID_PASSWORD');
    if(['student1','seanadmin'].includes(username.toLowerCase()))throw fault('USERNAME_EXISTS',409);
    const result=await client.auth.admin.createUser({email:username.toLowerCase()+'@'+usernameDomain,password:body.password,email_confirm:true,user_metadata:{display_name:displayName},app_metadata:{drive_managed:true,drive_role:'student',drive_username:username,drive_protected:false}});
    if(result.error){if(['email_exists','user_already_exists'].includes(result.error.code)||result.error.status===422)throw fault('USERNAME_EXISTS',409);throw fault('BACKEND_ERROR',500)}
    const user=result.data.user;
    try{unwrap(await client.from('profiles').insert({user_id:user.id,display_name:displayName,preferred_language:'en'}));await record('create',user)}catch(error){await client.auth.admin.deleteUser(user.id);throw error}
    return reply(publicUser(user),201);
   }
   if(body.action==='reset'){
    const user=await target();if(!passwordValid(body.password))throw fault('INVALID_PASSWORD');
    unwrap(await client.auth.admin.updateUserById(user.id,{password:body.password}));const auditRecorded=await record('reset',user).then(()=>true,()=>false);return reply({updated:true,id:user.id,auditRecorded});
   }
   if(body.action==='delete'){
    const user=await target();if(protectedUser(user))throw fault('PROTECTED_ACCOUNT',403);
    if(body.confirmation!==user.app_metadata.drive_username)throw fault('CONFIRMATION_REQUIRED');
    // A hard auth deletion cascades to this student's progress through schema.sql.
    unwrap(await client.auth.admin.deleteUser(user.id));const auditRecorded=await record('delete',user).then(()=>true,()=>false);return reply({deleted:true,id:user.id,auditRecorded});
   }
   throw fault('INVALID_ACTION');
  }catch(error){return reply({error:{code:error.code||'BACKEND_ERROR'}},error.status||500)}
 };
}
