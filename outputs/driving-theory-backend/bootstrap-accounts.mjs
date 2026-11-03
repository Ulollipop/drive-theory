// Run only against the approved dedicated Drive project. Secrets come from the environment.
const base=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
const domain=process.env.DRIVE_USERNAME_DOMAIN||'students.drive-theory.invalid';
if(!base?.startsWith('https://')||!key)throw Error('Set SUPABASE_URL and the server-side service key.');
const accounts=[
 ['Student1','student',process.env.DRIVE_STUDENT_PASSWORD,true],
 ['SeanAdmin','admin',process.env.DRIVE_ADMIN_PASSWORD,true],
 ['Sean1','student',process.env.DRIVE_SEAN1_PASSWORD,false]
];
if(accounts.some(a=>!a[2]||a[2].length<8))throw Error('Set DRIVE_STUDENT_PASSWORD, DRIVE_ADMIN_PASSWORD and DRIVE_SEAN1_PASSWORD using environment variables (at least eight characters each).');
async function request(path,{method='GET',body}={}){
 const r=await fetch(base+path,{method,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
 const data=await r.json();if(!r.ok)throw Error('Account bootstrap failed with HTTP '+r.status);return data;
}
let existing=[];
for(let page=1;;page++){const data=await request('/auth/v1/admin/users?page='+page+'&per_page=1000');existing.push(...data.users);if(data.users.length<1000)break;if(page>=100)throw Error('Unexpected account count; check the project.');}
for(const[username,role,password,protectedAccount]of accounts){
 const email=username.toLowerCase()+'@'+domain,found=existing.find(u=>u.email?.toLowerCase()===email);
 if(found&&(found.app_metadata?.drive_managed!==true||found.app_metadata?.drive_role!==role||found.app_metadata?.drive_protected!==protectedAccount||found.app_metadata?.drive_username!==username))throw Error('An existing account conflicts with the bootstrap account: '+username);
 const user=found||await request('/auth/v1/admin/users',{method:'POST',body:{email,password,email_confirm:true,user_metadata:{display_name:username},app_metadata:{drive_managed:true,drive_role:role,drive_username:username,drive_protected:protectedAccount}}});
 // Repair an interrupted first run without resetting passwords or existing profile preferences.
 const response=await fetch(base+'/rest/v1/profiles?on_conflict=user_id',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'return=minimal,resolution=ignore-duplicates'},body:JSON.stringify({user_id:user.id,display_name:username,preferred_language:'en'})});
 if(!response.ok)throw Error('Auth account created but profile setup needs attention for '+username);
 console.log(username+(found?': existing account retained; profile ensured':': '+(protectedAccount?'protected ':'')+role+' account created'));
}
