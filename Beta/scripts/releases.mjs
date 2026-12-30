import {readFileSync} from 'node:fs'
const releases=JSON.parse(readFileSync('releases.json','utf8'))
if(!Array.isArray(releases)||!releases.length)throw Error('No releases')
function compare(a,b){
 const [major,minor,patch=0]=a.split('.').map(Number)
 const [x,y,z=0]=b.split('.').map(Number)
 return major-x||minor-y||patch-z
}
for(const [i,{version,summary}] of releases.entries()){
 if(!/^\d+\.\d+(?:\.\d+)?$/.test(version)||!summary.trim()||summary.length>200||/[<>]/.test(summary))throw Error('Use a numbered release and a short, plain text summary')
 if(i&&compare(releases[i-1].version,version)<=0)throw Error('Newest version must come first')
}
export const version=releases[0].version
export const shared='const releaseNotes='+JSON.stringify(releases.slice(0,12))+';\n'+readFileSync('shared.js','utf8')
