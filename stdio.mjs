import {readFileSync} from 'node:fs'
import {createInterface} from 'node:readline'
import {server} from './mcp.js'
import {validate} from './runtime.js'
const invoke=server(JSON.parse(readFileSync(new URL('./catalog.json',import.meta.url))),validate)
for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
 let reply
 try{reply=invoke(JSON.parse(line))}
 catch{reply={jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}}}
 if(reply)process.stdout.write(JSON.stringify(reply)+'\n')
}
