// Short study groups, editable through custom unit and lesson options.
const extraUnits=[
 ['Cell biology|Cell structure|Biomolecules|Cell division','Plant biology|Transport|Photosynthesis|Growth','Human biology|Digestion|Circulation|Coordination','Genetics and ecology|Inheritance|Evolution|Ecosystems'],
 ['Crop production|Crop management|Plant propagation','Soil and water|Soil properties|Irrigation','Animal husbandry|Nutrition|Farm management'],
 ['Computer systems|Hardware|Data representation|Logic gates','Networks|Protocols|Network design','Programming|Algorithms|Python','Data systems|Database design|SQL','Web development|HTML and CSS|Client and server'],
 ['Mechanical systems|Mechanisms|Power transmission','Electrical technology|Circuits|Measurement','Construction|Drawings|Materials'],
 ['Agricultural systems|Farm machinery|Protected agriculture','Food technology|Processing|Preservation','Environmental management|Water management|Waste management'],
 ['Applied mathematics|Measurement|Graphs','Physical science|Forces|Energy','Materials|Properties|Applications','Biological systems|Cells|Microorganisms'],
 ['Accounting foundations|Accounting equation|Double entry','Books and ledgers|Journals|Trial balance','Financial statements|Income statement|Financial position','Cost accounting|Cost classification|Break-even analysis'],
 ['Business environment|Business objectives|Stakeholders','Organisation|Ownership|Management','Business functions|Marketing|Finance|Human resources'],
 ['Basic concepts|Scarcity|Opportunity cost','Markets|Demand and supply|Elasticity','Macroeconomics|National income|Inflation|Employment','International trade|Exchange rates|Balance of payments'],
 ['Descriptive statistics|Tables and charts|Measures of location','Probability|Events|Distributions','Inference|Sampling|Estimation'],
 ['Physical geography|Landforms|Climate','Human geography|Population|Settlements','Map skills|Map reading|Fieldwork'],
 ['Sri Lankan history|Early kingdoms|Colonial period|Independence','World history|Regional history|Modern developments','Source analysis|Evidence|Essay writing'],
 ['Political concepts|State and government|Power','Political institutions|Constitutions|Elections','Sri Lankan politics|Institutions|Political developments'],
 ['Formal logic|Propositions|Arguments','Scientific method|Hypotheses|Evidence'],
 ['Communication|Models|Audiences','Mass media|Media institutions|Media literacy','Practical communication|Writing|Production']
]
const languageUnits=['Language|Grammar|Comprehension|Essay writing','Literature|Poetry|Prose|Drama']
const cultureUnits=['History and culture|Historical background|Texts and traditions','Society|Values|Contemporary issues']
extraUnits.push(languageUnits,languageUnits,languageUnits,cultureUnits,
 ['Visual art|Drawing|Design','Art history|Sri Lankan art|World art'],
 ['Music theory|Rhythm|Melody','Performance|Practice|Appreciation'],
 ['Dance traditions|History|Styles','Performance|Technique|Choreography'],
 ['Theatre|Theatre history|Drama texts','Production|Acting|Stagecraft'],
 ['Food and nutrition|Nutrition|Meal planning','Home management|Household resources|Textiles'],
 languageUnits,languageUnits,cultureUnits,cultureUnits,cultureUnits,languageUnits,['Coursework|Class recording|Tutorial'])
if(extraUnits.length!==extraSubjects.length)throw Error('Course catalogue mismatch')
for(const units of extraUnits)syllabus.push(units.map(v=>v.split('|')))
let profile=baseProfile
function courseCount(){
 const units=subjectOrder().flatMap(s=>syllabus[s])
 return units.length+' units · '+units.reduce((n,u)=>n+u.length-1,0)+' lesson topics'
}
