const panels=new WeakMap();
export const mannHazeReference='https://science.nasa.gov/photojournal/plutos-majestic-mountains-frozen-plains-and-foggy-hazes/';
const regular=['曼恩（虚构）｜冰面与薄霾的游戏合成。成分、颜色和厚度不对应观测。',
  '曼恩（虚构）｜隐藏薄霾与表面边缘辉光，保留同一套模拟霜裂纹和光照。',
  '曼恩（虚构）｜将固体轮廓压暗，辨认边缘的散射层。不是实测大气或真实谱段。'];
const hypothetical='曼恩（虚构）｜本种子默认不画薄霾；这里只加假设散射层，不代表实际存在大气。';

export function syncMannIceHazeObservation(app,primary,redraw) {
  const model=primary?.userData?.mannIceHazeObservation ?? null;
  const old=panels.get(app);
  if (old?.model===model) return;
  if (old) {
    old.model.setMode(0);
    old.panel.remove();
    panels.delete(app);
  }
  if (!model) return;
  model.setMode(0);
  const doc=app.ownerDocument;
  const panel=doc.createElement('aside'), row=doc.createElement('div'), note=doc.createElement('span'), link=doc.createElement('a');
  panel.className='orbit-nebula-controls';
  panel.dataset.mannIceHazeObservation='gargantua-mann';
  panel.setAttribute('aria-label','曼恩极寒冰峰星（虚构）｜冰面和散射对照');
  Object.assign(panel.style,{flexDirection:'column',gap:'2px',padding:'3px 6px 7px',
    width:'min(342px, 42vw)',left:'max(calc(env(safe-area-inset-left) + 12px), calc(50vw - 260px))',
    transform:'none',boxSizing:'border-box',borderRadius:'19px'});
  row.className='orbit-nebula-bands';
  row.setAttribute('role','group');
  row.setAttribute('aria-label','对照同一虚构模型');
  Object.assign(row.style,{maxWidth:'100%',flexWrap:'wrap',justifyContent:'center'});
  note.setAttribute('role','status');
  Object.assign(note.style,{fontSize:'12px',lineHeight:'1.4',color:'#d5deee',maxWidth:'100%',textAlign:'center',overflowWrap:'anywhere'});
  link.href=mannHazeReference;
  link.target='_blank';
  link.rel='noopener noreferrer';
  link.textContent='真实类比 · NASA 冥王星逆光薄霾 ↗';
  Object.assign(link.style,{color:'#b9d8f8',fontSize:'12px',maxWidth:'100%',textAlign:'center'});
  const options=['合成外观','仅冰面',model.hypothetical ? '假设薄霾' : '仅薄霾'];
  const buttons=options.map((label,i)=>{
    const button=doc.createElement('button');
    button.type='button';
    button.textContent=label;
    button.style.minHeight='44px';
    button.style.setProperty('--signal',['#f5d38c','#bddef6','#93c9d1'][i]);
    button.addEventListener('click',()=>{
      if(panels.get(app)?.panel!==panel || !model.setMode(i)) return;
      reflect();
      redraw?.();
    });
    row.append(button);
    return button;
  });
  function reflect() {
    for(const [i,button] of buttons.entries()) button.setAttribute('aria-pressed',String(i===model.mode));
    note.textContent=model.hypothetical && model.mode===0 ? '曼恩（虚构）｜本种子默认只有模拟冰面；可选假设薄霾，比较散射与实质轮廓。'
      : model.hypothetical && model.mode===2 ? hypothetical : regular[model.mode];
  }
  reflect();
  panel.append(row,note,link);
  app.append(panel);
  panels.set(app,{panel,model});
}
