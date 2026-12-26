const {QueueClient}=require('@vercel/queue');
const queue=new QueueClient();

function slots(now){
 // 21:10–23:30 Beijing. Calculate from UTC, independent of the host timezone.
 const start=new Date(now).setUTCHours(13,10,0,0);
 const messages=[];
 for(let at=start;at<=start+140*60000;at+=60000){
   if(at<now)continue;
   messages.push({payload:{at},delaySeconds:Math.ceil((at-now)/1000),idempotencyKey:'draws-'+at});
 }
 return messages;
}

async function plan(now,send){
 const messages=slots(now);
 for(let i=0;i<messages.length;i+=100){
   let batch=messages.slice(i,i+100);
   for(let attempt=0;batch.length;attempt++){
     try{
       const results=await send('public-draws',batch);
       batch=batch.filter((_,index)=>!['sent','deferred'].includes(results[index]?.status));
     }catch(e){if(attempt===2)throw e}
     if(batch.length){
       if(attempt===2)throw Error('Incomplete queue batch');
       await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)));
     }
   }
 }
 return messages.length;
}

module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='GET'||!process.env.CRON_SECRET||req.headers.authorization!=='Bearer '+process.env.CRON_SECRET)
   return res.status(401).end();
 if(req.query?.check==='now'){
   const at=Date.now();
   await queue.send('public-draws',{at,check:true},{idempotencyKey:'check-'+Math.floor(at/60000)});
   return res.status(202).json({queued:true});
 }
 const scheduled=await plan(Date.now(),queue.sendBatch.bind(queue));
 console.log('Draw checks scheduled',scheduled);
 res.status(200).json({scheduled});
};
module.exports.plan=plan;
