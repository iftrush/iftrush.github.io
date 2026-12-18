"use strict";
const get = selector => document.querySelector(selector);
const el = (tag, text, cls) => {
  const item = document.createElement(tag);
  if (text != null) item.textContent = text;
  if (cls) item.className = cls;
  return item;
};
function button(label, fn, cls) {
  const b = el('button', label, cls);
  b.type = 'button';
  b.addEventListener('click',fn);
  return b;
}
function pressed(b, yes) { b.setAttribute('aria-pressed', String(yes)); }
const conditions = {cap:'With caption',vid:'Without caption',gt:'Recording'};
function trackInfo(track) {
  const [id,mode] = track.split('_');
  const name = models[id];
  const label = id === 'evoke' ? 'Video only' : conditions[mode];
  return {id, name, label, full:id === 'gt' ? name : name + ' · ' + label.toLowerCase()};
}
function trackButton(track, player, compact) {
  const {id,name,label,full} = trackInfo(track);
  const b = button(compact ? label : name,() => player.select(track),id === 'evoke' ? 'ours' : '');
  b.setAttribute('aria-label',full);
  b.dataset.track = track;
  if (!compact) b.append(el('small',id === 'gt' ? 'Reference audio' : label));
  return b;
}
function paintChoices(controls, track, playing) {
  for (const b of controls.querySelectorAll('[data-track]')) {
    const selected = track === b.dataset.track;
    pressed(b, selected);
    b.classList.toggle('sounding', selected && playing);
  }
}
const examples = [
  {
    key:'vgg_HYojEoDJiQc_000049', title:'What does the caption contribute?',
    hint:'Listen for background music in the hammering clip. Switch caption guidance on and off for Hunyuan-Foley, then compare it with Evoke.',
    tracks:['hunyuan_vid','hunyuan_cap','evoke_vid']
  },
  {
    key:'fs_clip_057', title:'Does every tap make a sound?',
    hint:'Watch each time the stick touches the stool. PrismAudio gets the sound of wood right with the caption but misses a tap. Try the same clip without the caption.',
    tracks:['prismaudio_cap','prismaudio_vid','evoke_vid']
  },
  {
    key:'fb_303', title:'What does the visual reasoner change?',
    hint:'Listen to the tool tapping the window trim. Compare the original recording, the Cosmos3 teacher, and the same model without a caption. Then listen to Evoke.',
    tracks:['gt_gt','cosmos_cap','cosmos_vid','evoke_vid']
  }
];
function renderExamples() {
  for (const {key,title,hint,tracks} of examples) {
    const clip = samples.find(s => s.key === key);
    const article = el('article'), row = el('div',null,'case'), fig = el('figure');
    const choices = el('div',null,'choices');
    choices.setAttribute('role','group');
    choices.setAttribute('aria-label',clip.caption);
    const player = new ComparisonPlayer(fig,(track,playing) => paintChoices(choices,track,playing));
    for (const track of tracks) choices.append(trackButton(track,player,false));
    player.load(clip,tracks[0]);
    fig.append(el('figcaption',clip.set + ' · ' + clip.caption));
    row.append(fig,choices);
    article.append(el('h3',title),el('p',hint,'hint'),row);
    get('#examples').append(article);
  }
}
function initExplorer() {
  const matrix = get('#matrix'), list = get('#sample-list'), filter = get('#dataset'), search = get('#search');
  const ex = new ComparisonPlayer(get('#sample-player'),(track,playing) => {
    paintChoices(matrix,track,playing);
    get('#now').replaceChildren(playing ? 'Now playing ' : 'Selected audio ',el('strong',trackInfo(track).full));
  });
  const header = el('div',null,'track header');
  header.append(el('span','Model'),el('span','Soundtrack'));
  matrix.append(header);
  for (const [id,name] of Object.entries(models)) {
    const row = el('div',null,'track'), group = el('div',null,'switch');
    const modes = id === 'gt' ? ['gt'] : id === 'evoke' ? ['vid'] : ['cap','vid'];
    for (const mode of modes) group.append(trackButton(id+'_'+mode,ex,true));
    row.append(el('strong',id==='gt' ? 'Original' : name,id==='evoke' ? 'ours' : ''),group);
    matrix.append(row);
  }
  const buttons = samples.map(clip => {
    const b = button('',()=>select(clip));
    const img = el('img');
    img.src = './static/media/' + clip.key + '/still.jpg';
    img.alt = '';
    img.loading = 'lazy';
    const body = el('span');
    body.append(el('small',clip.set),el('span',clip.caption,'desc'));
    b.append(img,body);
    b.title = clip.key + ' · ' + clip.caption;
    b.dataset.key = clip.key;
    list.append(b);
    return b;
  });
  function select(clip) {
    ex.load(clip, ex.track || 'evoke_vid');
    get('#sample-meta').textContent = clip.set + ' · ' + clip.key;
    get('#sample-title').textContent = clip.caption;
    buttons.forEach(b => pressed(b,b.dataset.key===clip.key));
  }
  function refresh() {
    const query = search.value.toLowerCase().trim();
    const visible = samples.filter((clip,i) => {
      const show = (!filter.value || clip.set===filter.value) &&
        (clip.caption+' '+clip.set+' '+clip.key).toLowerCase().includes(query);
      buttons[i].hidden = !show;
      return show;
    });
    list.querySelector('.empty')?.remove();
    get('#count').textContent = visible.length + (visible.length===1 ? ' clip' : ' clips');
    if (visible.length === 0) {
      list.append(el('p','No matches. Try a different search or benchmark.','empty'));
    } else if (!visible.includes(ex.clip)) select(visible[0]);
    list.scrollTop = list.scrollLeft = 0;
    const selected = buttons[samples.indexOf(ex.clip)];
    if (visible.includes(ex.clip)) {
      const first = buttons[samples.indexOf(visible[0])];
      if (list.scrollWidth > list.clientWidth + 2) list.scrollLeft = selected.offsetLeft - first.offsetLeft;
      else list.scrollTop = selected.offsetTop - first.offsetTop;
    }
  }
  filter.onchange = search.oninput = refresh;
  select(samples[0]);
  refresh();
}

// Column labels, precision, preferred direction, and definitions follow the report.
const avMetrics = [
  ['FD (VGG)',3,'lower','Distance between generated and recorded audio distributions in VGGish features.'],
  ['FD (PANN)',2,'lower','Distance between generated and recorded audio distributions in PANN features.'],
  ['FD (PaSST)',1,'lower','Distance between generated and recorded audio distributions in PaSST features.'],
  ['KL',3,'lower','Divergence between predicted audio-event distributions.'],
  ['ImageBind',3,'higher','Semantic agreement between each video and the generated audio.'],
  ['DeSync',3,'lower','Estimated audio and video offset. A small offset can still hide missing events.'],
  ['CLAP (LAION)',3,'higher','Agreement between generated audio and the reference text using LAION CLAP.'],
  ['CLAP (MS)',3,'higher','Agreement between generated audio and the reference text using Microsoft CLAP.']
];
const flatMetrics = [
  ['Physical confidence',3,'higher','How consistently acoustic properties reflect controlled physical changes.'],
  ['Event coverage',3,'higher','Fraction of annotated events matched by a generated sound.'],
  ['Timing error (ms)',1,'lower','Mean absolute timing error for matched events, in milliseconds.'],
  ['Perfect alignment',3,'higher','Fraction of generated soundtracks that cover every annotated event.'],
  ['CLAP (LAION)',3,'higher','Agreement between the generated audio and the reference text.'],
  ...['Attack','Decay','Fundamental frequency','Spectral centroid','Spectral flux','Spectral rolloff','Temporal modulation','Reverberation time','Direct-to-reverberant ratio'].map(label =>
    [label,3,'higher','Physical confidence for this acoustic property under controlled changes in the scene.'])
];
function initResults() {
  let benchmark = 'FoleyBench', mode = 'cap', metric = 2;
  const select = get('#metric'), chart = get('#chart');
  const metrics = () => benchmark==='FlatSounds' ? flatMetrics : avMetrics;
  function group(root,entries,change) {
    for (const [value,name] of Object.entries(entries)) {
      const b = button(name,()=>change(value));
      b.dataset.value = value;
      root.append(b);
    }
  }
  function setOptions() {
    select.replaceChildren(...metrics().map(([label],i) => new Option(label,String(i))));
    select.value = String(metric);
  }
  function draw() {
    get('#benchmark').querySelectorAll('button').forEach(b=>pressed(b,b.dataset.value===benchmark));
    get('#condition').querySelectorAll('button').forEach(b=>pressed(b,b.dataset.value===mode));
    const [name,digits,direction,desc] = metrics()[metric];
    get('#definition').replaceChildren(el('strong',name+' · '+direction+' is better. '),desc);
    const data = results[benchmark];
    const order = [...Object.values(models).slice(1),'Frieren'];
    const values = order.map(id => {
      const row = data[id];
      if (!row) return null;
      const shown = row[id==='Evoke'?'vid':mode]?.[metric];
      const other = id==='Evoke' ? undefined : row[mode==='cap'?'vid':'cap']?.[metric];
      return shown==null ? null : {id,shown,other};
    }).filter(Boolean);
    const max = Math.max(...Object.values(data).flatMap(row=>Object.values(row).map(v=>v[metric]||0))) * 1.05;
    const best = Math[direction==='lower'?'min':'max'](...values.map(v=>v.shown));
    chart.setAttribute('aria-label', benchmark+' · '+name+' · '+conditions[mode]);
    chart.replaceChildren();
    for(const {id,shown,other} of values) {
      const row=el('div',null,'bar-row'+(id==='Evoke'?' ours':''));
      const label=el('span',id),area=el('span',null,'bar-area'),num=el('span',shown.toFixed(digits),'number');
      row.setAttribute('role','row');
      label.setAttribute('role','rowheader');
      area.setAttribute('aria-hidden','true');
      num.setAttribute('role','cell');
      const fill=el('span',null,'fill');
      fill.style.width=100*shown/max+'%';
      area.append(fill);
      if(other!=null) {
        const dash=el('span',null,'outline');
        dash.style.width=100*other/max+'%';
        area.append(dash);
        row.title=conditions[mode==='cap'?'vid':'cap']+' · '+other.toFixed(digits);
      }
      if(shown===best) num.classList.add('best');
      row.append(label,area,num);
      chart.append(row);
    }
    get('#key-note').textContent='Bold values mark the best score in this comparison. The orange bar shows Evoke with video only.';
    const format=value=>value.toFixed(digits);
    const ours=data.Evoke.vid[metric],zero=data.Cosmos3.vid[metric],teacher=data.Cosmos3.cap[metric];
    get('#observation').textContent='On '+benchmark+', the '+name+' score is '+format(ours)+' for Evoke, '+format(zero)+' for zero-shot Cosmos3 without captions and '+format(teacher)+' for the caption-conditioned teacher. All three use the same frozen generator.';
  }
  group(get('#benchmark'),{FoleyBench:'FoleyBench',VGGSounder:'VGGSounder',FlatSounds:'FlatSounds'},next=>{
    if((benchmark==='FlatSounds')!==(next==='FlatSounds')) metric = next==='FlatSounds' ? 0 : 2;
    benchmark=next;
    setOptions();
    draw();
  });
  group(get('#condition'),{cap:'With caption',vid:'Without caption'},next=>{mode=next;draw();});
  select.onchange=()=>{metric=Number(select.value);draw();};
  setOptions();
  draw();
}
renderExamples();
initExplorer();
initResults();
