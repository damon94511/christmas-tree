const dialog=$('card'), statusLine=$('status')
const pictures=$('files')
$('edit').hidden=false
$('message').value=greeting
$('edit').onclick=()=>dialog.showModal()
$('close').onclick=()=>dialog.close()
$('note').value=defaultLetter
dialog.showModal()
$('close').focus()
let images=[],music=''
const recording=$('recording'),soundtrack=$('soundtrack')
soundtrack.onchange=async()=>{
  resetResult()
  recording.value=''
  music=''
  $('uploadSlot').hidden=soundtrack.value!=='upload'
  if(soundtrack.value!=='chorus'){
    $('track').textContent=soundtrack.value==='silent'?'这张贺卡将静音播放。':'请选择你有权分享的录音。'
    return
  }
  music='last-christmas'
  $('track').textContent='从第一段副歌开始，自动循环。'
}
soundtrack.onchange()
recording.onchange=async()=>{
  resetResult()
  music=''
  const file=recording.files[0]
  $('track').textContent='未选择歌曲，贺卡将静音播放。'
  if(!file)return
  busy(true)
  try{
    if(!/\.mp3$/i.test(file.name)||file.size>12*1024*1024||!file.size)throw Error('请选择 12 MB 以内的 MP3 文件')
    const url=await new Promise((resolve,reject)=>{
      const reader=new FileReader()
      reader.onload=()=>resolve('data:audio/mpeg;base64,'+reader.result.split(',')[1])
      reader.onerror=()=>reject(Error('未能读取录音'))
      reader.readAsDataURL(file)
    })
    const probe=new Audio()
    await new Promise((resolve,reject)=>{
      probe.onloadedmetadata=resolve
      probe.onerror=()=>reject(Error('浏览器无法播放该 MP3，请重新选择'))
      probe.src=url
    })
    music=url
    $('track').textContent='已选录音 · '+(file.size/1048576).toFixed(1)+' MB，预览时可试听。'
  }catch(error){
    recording.value=''
    $('track').textContent=error.message
  }finally{busy(false)}
}
function showRecord(entry){
  const row=document.createElement('div')
  const anchor=document.createElement('a')
  anchor.textContent=(entry.to||'圣诞贺卡')+' · '+new Date(entry.date).toLocaleString('zh-CN')
  anchor.href=entry.url
  anchor.target='_blank'
  anchor.rel='noopener'
  const button=document.createElement('button')
  button.textContent='复制链接'
  button.onclick=async()=>{
    try{await navigator.clipboard.writeText(entry.url);button.textContent='已复制'}
    catch{window.prompt('请复制贺卡链接',entry.url)}
  }
  row.append(anchor,button)
  $('records').prepend(row)
  $('history').querySelector('summary').textContent='已发布的贺卡（'+$('records').children.length+'）'
}
const historyKey='christmas-tree:published'
function savedCards(){
  return JSON.parse(localStorage.getItem(historyKey)||'[]')
}
async function restoreRecord(entry){
  if(Date.now()-entry.date<180000){
    try{
      await waitForCard('./cards/'+entry.id+'.json','HEAD',text=>{
        $('history').querySelector('summary').textContent=text
      })
    }catch(error){statusLine.textContent=error.message}
  }
  showRecord(entry)
}
try{savedCards().forEach(restoreRecord)}
catch{$('records').textContent='当前浏览器无法读取本机记录'}
const access=$('access')
window.addEventListener('pagehide',()=>access.value='')
async function publishCard(body){
  if(!access.value.trim().startsWith('github_pat_'))throw Error('请填写 GitHub 细粒度令牌')
  const id=Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,'0')).join('')
  const content=await new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(reader.result.split(',')[1])
    reader.onerror=()=>reject(Error('照片编码失败，请减少照片后再试'))
    reader.readAsDataURL(new Blob([body]))
  })
  const headers={Authorization:'Bearer '+access.value.trim(),'Content-Type':'application/json'}
  access.value=''
  const response=await fetch('https://api.github.com/repos/damon94511/christmas-tree/contents/cards/'+id+'.json',{
    method:'PUT',headers,redirect:'error',referrerPolicy:'no-referrer',
    body:JSON.stringify({message:'feat: 发布圣诞照片贺卡',branch:'feature/christmas-tree',content})
  })
  if(response.status===401)throw Error('令牌无效或已过期，请重新填写')
  if([403,404].includes(response.status))throw Error('请检查令牌是否允许写入 christmas-tree 的 Contents')
  if(!response.ok)throw Error('GitHub 未完成发布（'+response.status+'）')
  const entry={id,url:'https://damon94511.github.io/christmas-tree/?card='+id,to:$('to').value.trim(),date:Date.now()}
  try{localStorage.setItem(historyKey,JSON.stringify([...savedCards(),entry]))}
  catch{entry.unsaved=true}
  return entry
}
$('another').onclick=()=>location.reload()
function resetResult(){
  $('another').hidden=true
  $('link').hidden=$('copy').hidden=$('visit').hidden=true
  $('consent').checked=false
  statusLine.textContent='预览仅在本机播放。发布后请保存独立链接。'
}
function busy(active){
  for(const field of dialog.querySelectorAll('input,select,button,textarea'))field.disabled=active
}
async function compress(file){
  const photo=new Image()
  const url=URL.createObjectURL(file)
  photo.src=url
  try{await photo.decode()}finally{URL.revokeObjectURL(url)}
  const frame=document.createElement('canvas')
  const scale=Math.min(1,1440/Math.max(photo.width,photo.height))
  frame.width=Math.max(1,Math.round(photo.width*scale))
  frame.height=Math.max(1,Math.round(photo.height*scale))
  frame.getContext('2d').drawImage(photo,0,0,frame.width,frame.height)
  photo.removeAttribute("src")
  return frame.toDataURL('image/jpeg',.85)
}
pictures.onchange=async()=>{
  resetResult()
  images=[]
  $('thumbs').replaceChildren()
  busy(true)
  try{
    if(pictures.files.length>20)throw Error('每张贺卡最多 20 张照片')
    for(const file of pictures.files){
      statusLine.textContent='正在处理第 '+(images.length+1)+' 张照片'
      const src=await compress(file)
      images.push(src)
      const thumb=new Image()
      thumb.src=src
      const row=document.createElement('label')
      const line=document.createElement('input')
      line.placeholder='留空自动配暖心寄语'
      line.maxLength=32
      line.oninput=resetResult
      row.append(thumb,line)
      $('thumbs').append(row)
    }
    statusLine.textContent='已选择 '+images.length+' 张照片，按上方顺序播放'
  }catch(error){
    images=[]
    pictures.value=''
    $('thumbs').replaceChildren()
    statusLine.textContent='照片处理失败，请重新选择。'+error.message
  }finally{busy(false)}
}
for(const field of [$('message'),$('color'),$('to'),$('from'),$('note')])field.oninput=resetResult
function makeCard(){
  if(soundtrack.value!=='silent'&&!music)throw Error('请先选择配乐或切换为静音')
  return {music,wish:$('message').value.trim()||greeting,theme:$('color').selectedIndex,photos:images,
    captions:Array.from($('thumbs').querySelectorAll('input'),field=>field.value.trim()),
    to:$('to').value.trim(),from:$('from').value.trim(),letter:$('note').value.trim()||defaultLetter}
}
$('preview').onclick=async()=>{
  try{
    playCard(makeCard())
    $('controls').hidden=false
    $('burst').hidden=$('tone').hidden=true
    $('edit').textContent='继续编辑 ↗'
    dialog.close()
  }catch(error){statusLine.textContent=error.message}
}
$('publish').onclick=async()=>{
  if(!$('consent').checked){statusLine.textContent='请先确认公开发布。';return}
  busy(true)
  try{
    const body=JSON.stringify(makeCard())
    if(new Blob([body]).size>24*1024*1024)throw Error('内容超过 24 MB，请减少照片或缩小录音')
    statusLine.textContent='正在上传到 GitHub，请稍候…'
    const result=await publishCard(body)
    statusLine.textContent='上传成功，正在等贺卡上线。无需重复发布。'
    dialog.scrollTop=dialog.scrollHeight
    try{
      await waitForCard('./cards/'+result.id+'.json','HEAD',text=>{
        statusLine.textContent='已上传，无需重复发布。'+text
      })
    }catch(error){
      statusLine.textContent='已上传，'+error.message+'。可在发布记录中重新检查。'
      showRecord(result)
      return
    }
    showRecord(result)
    $('link').value=$('visit').href=result.url
    $('another').hidden=$('link').hidden=$('copy').hidden=$('visit').hidden=false
    statusLine.textContent=result.unsaved?'已上线，本机记录保存失败，请立即复制链接。':'贺卡已上线，可以复制成品链接了。'
    dialog.scrollTop=dialog.scrollHeight
  }catch(error){statusLine.textContent='发布状态提示：'+error.message}
  finally{access.value='';busy(false);$('consent').checked=false}
}
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('link').value);statusLine.textContent='已复制成品链接'}
  catch{$('link').select();statusLine.textContent='请手动复制选中的链接'}
}
const seek=$('seek')
const timestamp=seconds=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0')
seek.oninput=()=>{
  const seconds=Number(seek.value)
  started=performance.now()/1000-seconds
  if(music&&Number.isFinite(song.duration))song.currentTime=seconds%song.duration
}
setInterval(()=>{
  $('seekbar').hidden=!playing||dialog.open
  if(!playing||dialog.open||!stageEnd)return
  seek.max=stageEnd-.1
  if(!seek.matches(':active'))seek.value=clockTime
  $('timestamp').textContent=timestamp(clockTime)+' / '+timestamp(stageEnd)
},200)
