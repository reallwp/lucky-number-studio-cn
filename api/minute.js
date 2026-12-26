const {QueueClient}=require('@vercel/queue');
const {sync}=require('./draws');
const queue=new QueueClient();

module.exports=queue.handleNodeCallback(async({at})=>{
 if(!Number.isSafeInteger(at)||Math.abs(Date.now()-at)>180000)return;
 const {data,failed,changed}=await sync(true);
 console.log('Draw check',new Date(at).toISOString(),changed?'saved':'unchanged',
   Object.values(data).map(rows=>rows.at(-1)[0]).join(' '),'unavailable:',failed.join(','));
},{retry:(_,meta)=>meta.deliveryCount>=3?{acknowledge:true}:{afterSeconds:15}});
