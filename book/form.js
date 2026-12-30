(() => {
 'use strict';
 const endpoint='https://tazpulse-dev.airpulsemail.workers.dev/api/airpulse-intake';
 const id=k=>document.getElementById(k), form=id('visit'), day=id('date'), hour=id('time'), type=id('service'), feeNote=id('rate');
 const query=new URLSearchParams(location.search),repair=['AC repair','Heating service','Airflow or thermostat','Commercial HVAC'];
 const swampCooler='Commercial swamp cooler repair';
 const equipmentRepairs=['Walk-in cooler repair','Walk-in freezer repair',swampCooler];
 const equipmentRepair=()=>equipmentRepairs.includes(type.value);
 const commercialRepair=()=>type.value==='Commercial HVAC'||equipmentRepair();
 const iso=t=>new Date(t-7*3600000).toISOString(), hourName=h=>(h%12||12)+(h<12?' am':' pm');
 const maintenanceRate=()=>id('customerType').value==='Commercial'
   ? 'Commercial maintenance is quoted separately. Include your unit count and site hours.'
   : 'Residential maintenance: $85 per system for a one-time tune-up. Repairs cost extra.';
 const textForFee=fee=>fee===180?'$180 emergency service instead of $95. Repairs are extra.':fee===95?'$95 diagnostic fee, even if you approve repairs. Repairs are extra.':fee===0?'Free new-unit quote. Diagnostics are separate.':type.value==='Maintenance'?maintenanceRate():type.value==='Mini-split installation'?'$800 labor for a customer-supplied single-zone mini-split. Electrical power, extra zones and missing parts cost extra.':'We’ll confirm pricing with you. If a diagnosis is needed, the $95 fee applies whether or not you approve repairs.';
 let fee=null,startTime,baseNow;
 const localNow=()=>iso(baseNow+Date.now()-startTime);
 const emergencyTime=local=>local.slice(11,16)>='21:00'||local.slice(11,16)<'05:30';
 const message=id('message'), defaultHint=message.placeholder, maxNotes=message.maxLength;
 const notesPrefix=()=>equipmentRepair()?type.value+': ':'';

 function update(){
  if(equipmentRepair())id('customerType').value='Commercial';
  for(const option of id('customerType').options){
   if(option.value==='Residential')option.disabled=equipmentRepair();
  }
  const business=id('customerType').value==='Commercial';
  message.maxLength=maxNotes-notesPrefix().length;
  id('homeRate').hidden=business;
  id('siteRate').hidden=!business;
  if(equipmentRepair()){
   message.placeholder=type.value===swampCooler
    ? 'Which area does it serve? Is the fan running, air warm or water leaking?'
    : 'Current temperature, set temperature, symptoms and when the problem started.';
  }else if(type.value==='AC repair'){
   message.placeholder='What is the AC doing? Include the thermostat setting, room temperature and when it started.';
  }else if(type.value==='Heating service'){
   message.placeholder='What is the heater doing? Include the room temperature, thermostat setting and any error code.';
  }else if(type.value==='System replacement'){
   message.placeholder='How many systems? Tell us where they are, which rooms feel uncomfortable and what you’d like to change.';
  }else if(type.value==='Maintenance'){
   message.placeholder=business?'Property name, unit count if known, filter needs and site hours.':'How many systems? Include the last tune-up date if you know it.';
  }else{
   message.placeholder=type.value==='Commercial HVAC'?'Which room or suite? Include symptoms, unit ID if known and site access hours.':defaultHint;
  }
  const night=hour.value==='21:00'||hour.value==='ASAP';
  fee=night?180:type.value==='System replacement'?0:repair.slice(0,3).includes(type.value)?95:null;
  feeNote.textContent=textForFee(fee)+(night?' Call if you need an immediate response.':'');
  feeNote.classList.toggle('night',night);
  form.elements.accept.checked=false;
 }
 function populate(){
  const now=baseNow+Date.now()-startTime,local=iso(now),today=local.slice(0,10),h=Number(local.slice(11,13));
  day.min=today;day.max=iso(now+30*86400000).slice(0,10);
  const emergency=repair.includes(type.value)||equipmentRepair();
  if(!day.value||day.value<today)day.value=today;
  const choices=[];
  if(day.value===today&&emergencyTime(local)&&emergency)choices.push(new Option('Emergency now · $180','ASAP'));
  for(let k=6;k<=(emergency?21:20);k++){
   if(day.value===today&&k<=h)continue;
   choices.push(new Option(hourName(k)+' – '+hourName(k+2)+(k===21?' · $180':''),String(k).padStart(2,'0')+':00'));
  }
  if(!choices.length&&day.value===today){
   day.value=iso(now+86400000).slice(0,10); populate();return;
  }
  hour.replaceChildren(new Option('Choose a time',''),...choices);update();
 }
 function expireEmergency(){
  if(form.hidden||id('request').disabled||!hour.querySelector('option[value="ASAP"]')||emergencyTime(localNow()))return false;
  if(hour.value!=='ASAP'){hour.querySelector('option[value="ASAP"]').remove();return false}
  populate();
  id('error').textContent='Emergency pricing has ended. Choose a new arrival window or call us for help now.';
  return true;
 }
 const opts={credentials:'omit',redirect:'error',cache:'no-store'};
 async function start(){
  try{
   const response=await fetch(endpoint,{...opts,signal:AbortSignal.timeout(9000)});
   if(!response.ok)throw Error();
   const status=await response.json();
   if(!status.ready||!Number.isFinite(status.now))throw Error();
   startTime=Date.now();baseNow=status.now;
   if([...type.options].some(o=>o.value===query.get('service')))type.value=query.get('service');
   const selectedService=type.value;
   const serviceNotes=new Map(Object.entries({
     "AC repair": {
       "warm": "My AC is running but blowing warm air.",
       "start": "My AC won’t turn on.",
       "airflow": "Airflow is weak or uneven in my home.",
       "cycling": "My AC keeps starting and stopping.",
       "leak": "I see water near my AC.",
       "noise": "My AC is making an unusual noise."
     },
     "Heating service": {
       "start": "My heat won’t turn on.",
       "airflow": "The vents blow cool air when the heat is on.",
       "warm": "My home isn’t reaching the temperature set on the thermostat.",
       "cycling": "My heating system keeps starting and stopping.",
       "cold": "My heat stops working on cold mornings.",
       "code": "My thermostat shows an error when I try to heat the house."
     }
   }));
   const symptoms=serviceNotes.get(selectedService);
   const key=query.get('symptom');
   if(symptoms&&Object.hasOwn(symptoms,key)&&!message.value){
    const symptom=symptoms[key];
    message.value=symptom;
    let prefilled=true;
    message.addEventListener('input',()=>{prefilled=false},{once:true});
    type.addEventListener('change',()=>{
     if(prefilled&&type.value!==selectedService&&message.value===symptom)message.value='';
     prefilled=false;
    },{once:true});
   }
   const city=query.get('city');
   if(!id('city').value && ['Buckeye', 'El Mirage', 'Glendale', 'Goodyear', 'Morristown', 'Peoria', 'Phoenix', 'Sun City', 'Sun City West', 'Surprise', 'Waddell', 'Wickenburg', 'Wittmann', 'Youngtown'].includes(city)) id('city').value=city;
   if(commercialRepair()||(type.value==='Maintenance'&&query.get('property')==='Commercial'))id('customerType').value='Commercial';
   populate();id('loading').hidden=true;form.hidden=false;
   setInterval(expireEmergency,15000);
   document.addEventListener('visibilitychange',expireEmergency);
  }catch{
   id('loading').innerHTML='<h2>Request service directly</h2><p>Online scheduling is temporarily unavailable. Call or text us with your preferred time, or use our email form.</p><div class="actions"><a class="button" href="tel:+16232032367">Call AirPulse</a><a class="button outline" href="sms:+16232032367">Text us</a></div><p><a class="arrow" href="/#contact">Email request →</a></p>';
  }
 }
 type.addEventListener('change',()=>{if(commercialRepair())id('customerType').value='Commercial';populate()});
 id('customerType').addEventListener('change',update);
 day.addEventListener('change',populate);hour.addEventListener('change',update);
 form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(id('request').disabled||expireEmergency())return;
  const payload=Object.fromEntries(new FormData(form));payload.accept=form.elements.accept.checked;
  // Keep the intake service category compatible and identify the equipment in dispatch notes.
  if(equipmentRepair()){
   payload.service='Commercial HVAC';
   payload.message=notesPrefix()+payload.message;
   if(payload.message.length>maxNotes){
    id('error').textContent='Please shorten the notes to '+message.maxLength+' characters or fewer.';
    message.focus();return;
   }
  }
  payload.fee=fee;payload.source=query.get('source')==='google'?'google':'website';
  const summary=(hour.value==='ASAP'?'Emergency now':day.value+' · '+hour.selectedOptions[0].text+' Arizona time')+' · '+type.value;
  id('error').textContent='';id('request').disabled=true;id('request').textContent='Sending…';
  try{
   const response=await fetch(endpoint,{...opts,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)});
   const result=await response.json();
   if(!response.ok||result.received!==true){id('error').textContent=result.error||'Unable to verify your request. Please call us.';return}
   form.hidden=true;form.reset();id('receipt').textContent=summary;id('received').hidden=false;id('received').focus();
  }catch{id('error').textContent='We couldn’t verify receipt. Call or text 623-203-2367 to check.'}
  finally{id('request').disabled=false;id('request').textContent='Request my visit'}
 });
 start();
})();
