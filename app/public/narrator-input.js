// Match the player's request, not words in its subject or in an ordinary stage action.
const fold=text=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const descriptionVerb=/^(?:ird\s+(?:nekem\s+)?le|irj\s+le|leirnad|leirnatok|le\s+(?:tudnad|tudnatok)\s+irni|(?:tudnad|tudnal)\s+(?:reszletesen\s+)?leirni|mutasd\s+be|ecseteld|meseld\s+el)\b/u;
const requestVerb=/^(?:kerhetek|kernek|kerek|szeretnek|szeretnem|adnal|tudnal|tudsz|adj|adjal|irj|irjal|keszits|mondj|kuldj|mutass)\b[^.!?;]*?\b(?:leirast|leirnad)\b/u;
const descriptionNoun=/^(?:(?:egy|rovid|reszletes|pontos|alapos|teljes|szemleletes|bovebb)\s+)*leiras(?:t\b[^.!?;]*?\b(?:kerek|kernek|szeretnek)\b|\b)/u;
const observation=/^(?:mit\s+latok|mi\s+latszik|hogy(?:an)?\s+nez\s+ki)\b/u;

function isDescription(text){
  const request=fold(text).replace(/^(?:(?:kerlek(?:\s+szepen)?|legyszi|legyel\s+szives|szepen\s+kerlek)[\s,:!–-]+)+/u,'');
  return descriptionVerb.test(request)||requestVerb.test(request)||descriptionNoun.test(request)||observation.test(request);
}

export function narratorInput(text){
  const requests=[];
  if(typeof text!=='string')return {requests,rest:text};
  const rest=text.replace(/\\?\*([^*]+?)\\?\*/gu,(block,content)=>{
    const message=content.trim(),prefix=/^rendszer(?=[\s!:,.;–-]|$)[\s!:,.;–-]*/iu.exec(message);
    const question=prefix?message.slice(prefix[0].length).trim():message;
    if(!question)return block;
    if(!prefix&&!isDescription(question))return block;
    const kind=prefix?'system':'description';
    const previous=requests.find(r=>r.kind===kind);
    if(previous)previous.question+='\n'+question;
    else requests.push({kind,question});
    return ' ';
  });
  return {requests,rest:requests.length?rest.replace(/[^\S\r\n]{2,}/gu,' ').trim():text};
}
