const symbols = new Set(('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og').split(' '));
const channels = ['anonymous','email'];
const rows = table => '/tablesdb/letters/tables/'+table+'/rows';

function normalize(entry) {
  if (typeof entry !== 'string' || entry.length > 108 || /[\u0000-\u001f\u007f\u2028\u2029]/.test(entry)) return '';
  const parts = entry.split(/[｜|]/).map(s => s.trim());
  const [symbol, line, by=''] = parts;
  if (parts.length > 3 || !symbols.has(symbol) || !line || line.length > 80 || by.length > 24) return '';
  return parts.filter(Boolean).join('｜');
}

export default async function main({req,res,error}) {
  const base=process.env.APPWRITE_FUNCTION_API_ENDPOINT.replace(/\/$/,'');
  const project=process.env.APPWRITE_FUNCTION_PROJECT_ID;
  const key=req.headers['x-appwrite-key'];
  const reply=(status,data={})=>res.json(data,status,{'cache-control':'no-store'});
  async function api(path,body,jwt) {
    const headers={'X-Appwrite-Project':project,'Content-Type':'application/json'};
    if(jwt) headers['X-Appwrite-JWT']=jwt;
    else headers['X-Appwrite-Key']=key;
    const r=await fetch(base+path,{headers,method:body?'POST':'GET',body:JSON.stringify(body),signal:AbortSignal.timeout(8000)});
    if(!r.ok)throw Object.assign(new Error('Appwrite request failed'),{status:r.status,type:(await r.json().catch(()=>({}))).type});
    return r.json();
  }
  async function visible(table){
    const result=[];
    let after;
    do {
      const params=new URLSearchParams();
      const filters=[{method:'equal',attribute:'approved',values:[true]},{method:'limit',values:[100]}];
      if(after)filters.push({method:'cursorAfter',values:[after]});
      for(const query of filters)params.append('queries[]',JSON.stringify(query));
      const data=await api(rows(table)+'?'+params);
      for(const row of data.rows){
        const line=normalize(row.entry);
        if(row.approved===true && line)result.push({time:row.$updatedAt,line});
      }
      if(data.rows.length<100)break;
      after=data.rows.at(-1).$id;
    }while(after);
    return result;
  }
  try{
    if(req.method==='GET'){
      const all=(await Promise.all(channels.map(visible))).flat();
      all.sort((a,b)=>Date.parse(a.time)-Date.parse(b.time));
      return reply(200,{entries:all.map(item=>item.line)});
    }
    if(req.method!=='POST')return reply(405);
    if(req.bodyText.length>2048)return reply(400);
    let input;
    try{input=JSON.parse(req.bodyText)}catch{return reply(400)}
    const {channel,rowId,entry}=input||{};
    const line=normalize(entry);
    if(!line || !channels.includes(channel) || typeof rowId!=='string' ||
       !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(rowId) ||
       Object.keys(input).some(k=>!['channel','entry','rowId'].includes(k)))return reply(400);
    if(channel==='email'){
      const jwt=req.headers['x-appwrite-user-jwt'];
      if(!jwt)return reply(401);
      const account=await api('/account',null,jwt);
      if(!account.status || !account.email || !account.emailVerification)return reply(401);
    }
    // Only the owner can update a row. Newly created rows use the false column default.
    const saved=await api(rows(channel),{rowId,data:{entry:line},permissions:[]});
    return reply(201,{rowId:saved.$id});
  }catch(e){
    error('Letters: '+(e.status||500)+' '+(e.type||e.name));
    return reply([401,409,429].includes(e.status)?e.status:503);
  }
}
