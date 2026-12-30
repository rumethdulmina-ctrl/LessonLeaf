import http from 'node:http'
import {execFileSync} from 'node:child_process'
execFileSync("bash",["scripts/build.sh"])
const app=(await import('../dist/server/index.js')).default
const args=process.argv.slice(2)
const port=Number((args.includes('--port')&&args[args.indexOf('--port')+1])||process.env.PORT||5173)
http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost')
 const response=await app.fetch(new Request(url,{headers:{'oai-authenticated-user-id':'local-preview'}}),{})
 res.writeHead(response.status,Object.fromEntries(response.headers))
 res.end(Buffer.from(await response.arrayBuffer()))
}).listen(port,'0.0.0.0',()=>console.log('Development preview on port '+port))
