const {QueueClient}=require('@vercel/queue');
const {sync}=require('./draws');
const queue=new QueueClient();

module.exports=queue.handleNodeCallback(async({at,check})=>{
 if(!Number.isSafeInteger(at)||Math.abs(Date.now()-at)>180000)return;
 const {data,failed,changed,pending,matched}=await sync(true,undefined,check);
 console.log('Draw check',new Date(at).toISOString(),changed?'saved':'unchanged',
   Object.values(data).map(rows=>rows.at(-1)[0]).join(' '),'matched:',matched.join(','),'pending:',pending.join(','),'unavailable:',failed.join(','));
},{retry:(_,meta)=>meta.deliveryCount>=3?{acknowledge:true}:{afterSeconds:15}});
