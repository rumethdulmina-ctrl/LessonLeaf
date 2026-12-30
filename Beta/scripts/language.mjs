import {readFileSync} from 'node:fs'
const read=name=>readFileSync(new URL('../view/'+name,import.meta.url),'utf8')
const rows=name=>read(name).trim().split(/\r?\n/).map(row=>row.split('|'))
const original=JSON.parse(read('subjects.json')).flat()
const localized=rows('sinhala.txt')
const labels=new Map()
function register(en,si){
 if(!en||!si||si!==si.trim()||/[<>]/.test(si))throw Error('Invalid study label for '+en)
 if(labels.has(en)&&labels.get(en)!==si)throw Error('Different translations for '+en)
 labels.set(en,si)
}
if(original.length!==localized.length)throw Error('Sinhala unit count mismatch')
original.forEach((unit,i)=>{
 if(unit.length!==localized[i].length)throw Error('Missing Sinhala topic in '+unit[0])
 unit.forEach((en,j)=>register(en,localized[i][j]))
})
for(const row of rows('sinhala-extra.txt')){
 if(row.length!==2)throw Error('Invalid bilingual label')
 register(...row)
}
export const language='const siLabels='+JSON.stringify([...labels])+';'
