/* 桜降る代に決闘を 卡片搜尋 — 統一規則：沒選＝不限制、選了＝只要這些；同組 OR、跨組 AND
 * 卡圖、構築規則、Deck Code 解析與 index.html 共用 ../js/common.js */
'use strict';
(function(){
var THEME_KEY = 'sakurasearch_theme', PAGE_SIZE = 60, CMT = '_SAKURAcomment';
var LANG_KEY = 'sakurasearch_lang';
function lang(){ return localStorage.getItem(LANG_KEY) == 'TW' ? 'TW' : 'JP'; }
var results = [], shown = 0, currentIdx = -1;
function el(id){ return document.getElementById(id); }
function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
function norm(s){ return String(s).normalize('NFKC').toUpperCase(); }
function thumb(c){ return cardImgSrc(c); }

/* ===== 每張卡預先算好各條件組的值 ===== */
function uniq(a){ return a.filter(function(v, k){ return a.indexOf(v) == k; }); }
var NORMAL = '通常札', SPECIAL = '切札';
var CARDS = cardData.map(function(c, i){
	var own = ownersOf[c[ID]], dist = cardRange(c), f = formOf(c);
	return {
		c: c, idx: i,
		v: {
			use: [], out: [],
			fmt: FORMAT_LIST.map(function(x){ return x[0]; }).filter(function(x){ return own.some(function(v){ return allowed(v, x); }); }),
			megami: uniq(own.map(function(v){ return megamiByNo[vNo(v)].name; })),
			form: [/^O/.test(f) ? '原版' : 'アナザー'],
			zone: [isSpecial(c) ? SPECIAL : NORMAL], type: [c[TYPE]], sub: [c[SUB] || '無'],
			keyword: keywordsOf(c), dist: dist.map(String)
		},
		dist: dist.length ? Math.min.apply(null, dist) : null,
		cost: typeof c[COST] == 'number' ? c[COST] : null, cap: typeof c[CAPACITY] == 'number' ? c[CAPACITY] : null,
		hay: {}
	};
});

/* ===== 條件組定義 ===== */
function chipLabels(list, hex){ var o = {}; list.forEach(function(k){ o[k] = '<i class="color-chip" style="background:' + hex[k] + '"></i>' + k; }); return o; }
function typesSel(){ return state.sel.type; }
function typeAllows(list){ var s = typesSel(); return !s.length || s.some(function(t){ return list.indexOf(t) != -1; }); }

var MEGAMI_LABEL = {};
megamiData.forEach(function(m){ MEGAMI_LABEL[m.name] = '<i class="color-chip" style="background:' + m.hex + '"></i>' + m.name + ' <small>' + esc(m.zh) + '</small>'; });
var FMT_NAME = {}; FORMAT_LIST.forEach(function(f){ FMT_NAME[f[0]] = f[1]; });
var DISTS = []; for(var di = 0; di <= 15; di++) DISTS.push(String(di));
var FACETS = [
	{key:'use', label:'牌組', values:['1'], text:'所選メガミ可用', labelOf:function(){ return '只顯示目前所選メガミ可用的卡'; }},
	{key:'out', label:'未放入', values:['1'], text:'未放入牌組', labelOf:function(){ return '隱藏已放入牌組的卡'; }},
	{key:'fmt', label:'賽制', values: FORMAT_LIST.map(function(f){ return f[0]; }), labelOf:function(v){ return FMT_NAME[v]; }},
	{key:'megami', label:'メガミ', values: megamiData.map(function(m){ return m.name; }), labelHtml: MEGAMI_LABEL},
	{key:'form', label:'形態', values:['原版','アナザー']},
	{key:'zone', label:'通常札／切札', values:[NORMAL, SPECIAL]},
	{key:'type', label:'種類', values: TYPE_LIST, labelHtml: chipLabels(TYPE_LIST, TYPE_HEX)},
	{key:'sub', label:'副類別', values: SUB_LIST.concat(['無'])},
	{key:'dist', label:'適正距離', values: DISTS, modal:'dm'},
	{key:'cost', label:'消費', range:true, show:function(){ var z = state.sel.zone; return !z.length || z.indexOf(SPECIAL) != -1; }},
	{key:'cap', label:'納', range:true, show:function(){ return typeAllows(['付与']); }},
	{key:'keyword', label:'效果關鍵字', values: KEYWORD_LIST.map(function(k){ return k[0]; }), modal:'km'}
];
var MODE_HINT = {any:'任一：具有任一個所選項目即可。', all:'全部：所選項目都要有，可以多出其他項目。', exact:'完全一致：剛好就是所選項目，不能多也不能少。'};
function facet(key){ return FACETS.filter(function(f){ return f.key == key; })[0]; }
function visible(f){ return !f.show || f.show(); }

/* ===== 狀態（同步到網址） ===== */
var state = {q:'', sel:{}, mode:{}, range:{}, sort:'id', dir:1};
FACETS.forEach(function(f){ if(f.range) state.range[f.key] = [null, null]; else state.sel[f.key] = []; if(f.modal) state.mode[f.key] = 'any'; });

function toURL(){
	var p = new URLSearchParams();
	if(state.q) p.set('q', state.q);
	FACETS.forEach(function(f){
		if(f.range){ var r = state.range[f.key]; if(r[0] != null || r[1] != null) p.set(f.key, (r[0] != null ? r[0] : '') + '~' + (r[1] != null ? r[1] : '')); }
		else if(state.sel[f.key].length) p.set(f.key, state.sel[f.key].join(','));
	});
	FACETS.forEach(function(f){ if(f.modal && state.mode[f.key] != 'any') p.set(f.modal, state.mode[f.key]); });
	if(state.sort != 'id') p.set('sort', state.sort);
	if(state.dir < 0) p.set('dir', 'desc');
	var s = p.toString();
	history.replaceState(history.state, '', location.pathname + (s ? '?' + s : ''));
}
function fromURL(){
	var p = new URLSearchParams(location.search);
	state.q = p.get('q') || '';
	FACETS.forEach(function(f){
		var v = p.get(f.key); if(!v) return;
		if(f.range){ var m = v.split('~'); state.range[f.key] = [m[0] ? +m[0] : null, m[1] ? +m[1] : null]; }
		else state.sel[f.key] = v.split(',').filter(function(x){ return f.values.indexOf(x) != -1; });
	});
	FACETS.forEach(function(f){ if(f.modal){ var mv = p.get(f.modal); state.mode[f.key] = (mv == 'all' || mv == 'exact') ? mv : 'any'; } });
	state.sort = SORT_KEY[p.get('sort')] ? p.get('sort') : 'id';
	state.dir = p.get('dir') == 'desc' ? -1 : 1;
}

/* ===== 關鍵字＋語法（類 Scryfall） =====
 * 一般字：空格＝且、-字＝排除、"片語"
 * 欄位：名:/n:  文:/o:  ID:  註:
 * m:メガミ（日文、中文） f:形態（原版、A1…） t:種類 s:副類別 z:通常札／切札 k:效果關鍵字；部分文字即可
 * 間合:4（適正距離包含 4） 數值 cost（消費）/ cap（納）：= : > >= < <= !=
 */
var FIELD_ALIAS = {'名':'name','NAME':'name','N':'name','文':'text','TEXT':'text','O':'text','ID':'id','註':'memo','MEMO':'memo'};
var KEY_ALIAS = {'COST':'cost','消費':'cost','CAP':'cap','納':'cap','DIST':'dist','間合':'dist','距離':'dist',
	'M':'megami','MEGAMI':'megami','メガミ':'megami','女神':'megami','F':'form','FORM':'form','形態':'form','T':'type','TYPE':'type','種類':'type','S':'sub','SUB':'sub','副類別':'sub',
	'Z':'zone','ZONE':'zone','K':'keyword','KW':'keyword','關鍵字':'keyword'};
var NUM_KEYS = ['cost','cap'];
function numCompare(op, v, n){
	if(v == null || isNaN(v)) return false;
	if(op == ':' || op == '=') return v == n;
	if(op == '!=') return v != n;
	if(op == '>') return v > n; if(op == '>=') return v >= n;
	if(op == '<') return v < n; if(op == '<=') return v <= n;
	return false;
}
function buildSyntax(key, op, val){
	var k = KEY_ALIAS[norm(key)];
	if(!k) return null;
	if(NUM_KEYS.indexOf(k) != -1){
		var n = +val; if(isNaN(n) || val === '') return null;
		return function(x){ return numCompare(op, x[k], n); };
	}
	if(op != ':' && op != '=' && op != '!=') return null;
	var w = norm(val), test;
	if(k == 'dist') test = function(x){ return x.v.dist.indexOf(w) != -1; };
	else if(k == 'megami') test = function(x){ return x.v.megami.some(function(n){ var m = megamiData.filter(function(y){ return y.name == n; })[0]; return norm(m.name + ' ' + m.zh).indexOf(w) != -1; }); };
	else if(k == 'form') test = function(x){ return norm(x.v.form[0]) == w || formOf(x.c) == w; };
	else test = function(x){ return x.v[k].some(function(s){ return norm(s).indexOf(w) != -1; }); };
	return op == '!=' ? function(x){ return !test(x); } : test;
}
function parseQuery(q){
	var out = [], re = /(-?)(?:"([^"]*)"|((?:[^\s"]|"[^"]*")+))/g, m;
	q = String(q).replace(/[“”]/g, '"').replace(/　/g, ' ');
	while((m = re.exec(q))){
		var neg = m[1] == '-';
		if(m[2] != null){ var ph = norm(m[2]); if(ph) out.push({neg: neg, field: null, word: ph}); continue; }
		var tok = m[3];
		var sm = tok.match(/^([^\s:：=<>!]+)(>=|<=|!=|=|:|：|>|<)(.+)$/);
		if(sm){
			var op = sm[2] == '：' ? ':' : sm[2], val = sm[3].replace(/^"|"$/g, '');
			var test = buildSyntax(sm[1], op, val);
			if(test){ out.push({neg: neg, test: test}); continue; }
			var field = (op == ':') ? FIELD_ALIAS[norm(sm[1])] : null;
			if(field){ out.push({neg: neg, field: field, word: norm(val)}); continue; }
		}
		var word = norm(tok);
		if(word) out.push({neg: neg, field: null, word: word});
	}
	return out;
}
function hay(x, field, comments){
	var c = x.c;
	if(field == 'name') return norm(c[NAME] + '\u0001' + c[NAMEZH]);
	if(field == 'id') return norm(c[ID] + ' ' + officialNo(c));
	if(field == 'memo') return norm(comments[c[ID]] || '');
	if(field == 'text') return norm(c[TEXT] + '\u0001' + c[TEXTZH]);
	x.hay.a = x.hay.a || norm([c[ID], officialNo(c), c[NAME], c[NAMEZH], c[TYPE], c[SUB], c[TEXT], c[TEXTZH]].concat(ownersOf[c[ID]].map(function(v){ return variantName(v) + ' ' + variantName(v, true); })).join('\u0001'));
	return x.hay.a + '\u0001' + norm(comments[c[ID]] || '');
}
function textPass(x, terms, comments){
	for(var i = 0; i < terms.length; i++){
		var t = terms[i], hit;
		if(t.test) hit = t.test(x);
		else hit = hay(x, t.field, comments).indexOf(t.word) != -1;
		if(hit == t.neg) return false;
	}
	return true;
}

/* ===== 篩選（含各選項的張數） ===== */
function facetPass(f, x){
	if(f.range){
		var r = state.range[f.key], v = x[f.key];
		if(r[0] == null && r[1] == null) return true;
		if(v == null) return false;
		return (r[0] == null || v >= r[0]) && (r[1] == null || v <= r[1]);
	}
	var sel = state.sel[f.key];
	if(!sel.length) return true;
	var vals = x.v[f.key];
	if(f.modal && state.mode[f.key] == 'all') return sel.every(function(s){ return vals.indexOf(s) != -1; });
	if(f.modal && state.mode[f.key] == 'exact') return vals.length == sel.length && sel.every(function(s){ return vals.indexOf(s) != -1; });
	return sel.some(function(s){ return vals.indexOf(s) != -1; });
}
function isActive(f){
	if(!visible(f)) return false;
	if(f.range){ var r = state.range[f.key]; return r[0] != null || r[1] != null; }
	return state.sel[f.key].length > 0;
}
var counts = {};
var SORT_KEY = {id:function(x){ return x.idx; }, dist:function(x){ return x.dist; }, cost:function(x){ return x.cost; }, cap:function(x){ return x.cap; }, name:function(x){ return x.c[NAME]; }, type:function(x){ return TYPE_LIST.indexOf(x.c[TYPE]); }};
function compute(){
	var terms = parseQuery(state.q), comments = {};
	if(terms.length){ for(var k = 0; k < localStorage.length; k++){ var key = localStorage.key(k); if(key && key.slice(-CMT.length) == CMT) comments[key.slice(0, -CMT.length)] = localStorage.getItem(key) || ''; } }
	var pool = deckPool(deck);
	CARDS.forEach(function(x){
		x.v.use = !deck.megami.length || pool.indexOf(x.c) != -1 ? ['1'] : [];
		x.v.out = inDeck(x.c, deck) ? [] : ['1'];
	});
	var act = FACETS.filter(isActive), out = [];
	counts = {}; FACETS.forEach(function(f){ counts[f.key] = {}; });
	function add(f, x){ if(f.range) return; x.v[f.key].forEach(function(v){ counts[f.key][v] = (counts[f.key][v] || 0) + 1; }); }
	CARDS.forEach(function(x){
		if(terms.length && !textPass(x, terms, comments)) return;
		var fails = [];
		for(var i = 0; i < act.length && fails.length < 2; i++) if(!facetPass(act[i], x)) fails.push(act[i]);
		if(!fails.length){ out.push(x); FACETS.forEach(function(f){ add(f, x); }); }
		else if(fails.length == 1) add(fails[0], x);
	});
	var s = state.sort, d = state.dir;
	if(s != 'id' || d < 0){
		var key = SORT_KEY[s];
		out.sort(function(a, b){
			var va = key(a), vb = key(b);
			if(va == null && vb == null) return a.idx - b.idx;
			if(va == null) return 1; if(vb == null) return -1;
			var r = typeof va == 'string' ? va.localeCompare(vb, 'ja') : (va == vb ? 0 : va < vb ? -1 : 1);
			return r ? r * d : a.idx - b.idx;
		});
	}
	return out;
}

/* ===== 畫面 ===== */
function chipHtml(f, v){
	var on = state.sel[f.key].indexOf(v) != -1, n = counts[f.key][v] || 0;
	var label = f.labelHtml && f.labelHtml[v] ? f.labelHtml[v] : f.labelOf ? f.labelOf(v) : esc(v);
	var cls = 'chip' + (!n && !on ? ' zero' : '');
	return '<label class="' + cls + '"><input type="checkbox" data-f="' + f.key + '" value="' + esc(v) + '"' + (on ? ' checked' : '') + '><span>' + label + ' <span class="n">' + n + '</span></span></label>';
}
function renderFacets(){
	var scrolls = {}; document.querySelectorAll('#facets .chips.scroll').forEach(function(e){ scrolls[e.dataset.f] = e.scrollTop; });
	var html = '<div class="helpbox">每一組：<b>沒選＝不限制</b>，選了＝只要這些。同組任一符合，不同組要同時符合。數字＝符合其他條件、且具有該選項的張數（0 的選項會變淡）。<br>' +
		'<details><summary><b>搜尋框語法</b>（可和下方條件一起用）</summary>' +
		'空格＝且，<code>-字</code>＝排除，<code>"…"</code>＝片語；<code>名:</code> <code>文:</code> <code>ID:</code> <code>註:</code> 指定欄位<br>' +
		'<code>m:</code>メガミ　<code>f:</code>形態（原版、A1…）　<code>t:</code>種類　<code>s:</code>副類別　<code>z:</code>通常札／切札　<code>k:</code>效果關鍵字（輸入部分文字即可）<br>' +
		'<code>間合:4</code> 適正距離包含 4　<b>數值</b> <code>消費</code>　<code>納</code>：<code>= &gt; &gt;= &lt; &lt;= !=</code><br>' +
		'例：<code>m:ユリナ t:攻撃 間合:4</code>　<code>z:切札 消費&lt;=2 s:対応</code>　<code>畏縮 -m:ハツミ</code>（中文效果也能搜）</details></div>';
	FACETS.forEach(function(f){
		if(!visible(f)) return;
		var sub = f.ctx ? '<span class="sub">（' + f.ctx + '）</span>' : '';
		var clr = isActive(f) ? '<button data-clear="' + f.key + '">清除</button>' : '';
		html += '<div class="fgroup' + (f.ctx && typesSel().length ? ' ctx' : '') + '"><div class="hd"><h3>' + f.label + sub + '</h3>' + clr + '</div>';
		if(f.range){
			var r = state.range[f.key];
			html += '<div class="range"><input type="number" inputmode="numeric" data-r="' + f.key + '" data-i="0" placeholder="最小" value="' + (r[0] != null ? r[0] : '') + '">〜' +
				'<input type="number" inputmode="numeric" data-r="' + f.key + '" data-i="1" placeholder="最大" value="' + (r[1] != null ? r[1] : '') + '"></div>';
		} else {
			html += '<div class="chips' + (f.scroll ? ' scroll' : '') + '" data-f="' + f.key + '">' + f.values.map(function(v){ return chipHtml(f, v); }).join('') + '</div>';
			if(f.modal){ var md = state.mode[f.key]; html += '<div class="coloropts"><div class="seg small"><span class="seglabel">比對</span><button data-mf="' + f.key + '" data-mode="any" class="' + (md == 'any' ? 'on' : '') + '">任一</button><button data-mf="' + f.key + '" data-mode="all" class="' + (md == 'all' ? 'on' : '') + '">全部</button><button data-mf="' + f.key + '" data-mode="exact" class="' + (md == 'exact' ? 'on' : '') + '">完全一致</button></div></div>' + '<div class="note">' + MODE_HINT[md] + '</div>'; }
		}
		html += '</div>';
	});
	el('facets').innerHTML = html;
	document.querySelectorAll('#facets .chips.scroll').forEach(function(e){ if(scrolls[e.dataset.f]) e.scrollTop = scrolls[e.dataset.f]; });
}
function renderActive(){
	var html = '', n = 0;
	FACETS.forEach(function(f){
		if(!isActive(f)) return;
		var txt;
		if(f.range){ var r = state.range[f.key]; txt = (r[0] != null ? r[0] : '') + '〜' + (r[1] != null ? r[1] : ''); }
		else { var md = f.modal ? state.mode[f.key] : 'any'; txt = f.text ? f.text : state.sel[f.key].map(function(v){ return esc(f.labelOf ? f.labelOf(v) : v); }).join(md == 'any' ? '／' : '＋') + (md == 'exact' ? '（完全一致）' : ''); }
		html += '<button class="achip" data-rm="' + f.key + '"><i>' + f.label + '</i><b>' + txt + '</b><span class="x">✕</span></button>'; n++;
	});
	if(n > 1) html += '<button class="achip clearall" id="chipClearAll">全部清除</button>';
	el('activeChips').innerHTML = html;
	var b = el('filterBadge'); b.hidden = !n; b.textContent = n;
}
function cardTile(x, i){
	var c = x.c, dn = inDeck(c, deck);
	return '<button class="card" data-idx="' + i + '"><div class="imgwrap"><img loading="lazy" decoding="async" src="' + esc(thumb(c)) + '" alt="">' + (dn ? '<span class="inDeck">✓</span>' : '') + '</div>' +
		'<div class="cap"><div class="cid">' + esc(megamiOf(c).name + (isSpecial(c) ? '・切札' : '')) + '</div><div class="cname">' + esc(c[NAME]) + '</div></div></button>';
}
var RES = [];
function renderMore(){
	if(shown >= results.length) return;
	var end = Math.min(shown + PAGE_SIZE, results.length), html = '';
	for(var i = shown; i < end; i++) html += cardTile(RES[i], i);
	el('grid').insertAdjacentHTML('beforeend', html);
	shown = end;
}
function run(keepScroll){
	RES = compute();
	results = RES.map(function(x){ return x.c; });
	shown = 0;
	el('grid').innerHTML = results.length ? '' : '<div class="empty">沒有符合條件的卡片</div>';
	renderMore();
	el('count').textContent = results.length + ' / ' + CARDS.length + ' 張';
	el('count2').textContent = results.length;
	el('sort').value = state.sort; el('dir').textContent = state.dir > 0 ? '↑' : '↓';
	renderActive();
	if(el('filterSheet').classList.contains('open')) renderFacets();
	toURL();
	if(!keepScroll) window.scrollTo(0, 0);
}
var timer = null;
function runLater(){ clearTimeout(timer); timer = setTimeout(run, 200); }

function clearFacet(key){ var f = facet(key); if(f.range) state.range[key] = [null, null]; else state.sel[key] = []; if(f.modal) state.mode[key] = 'any'; }
function clearAll(){ FACETS.forEach(function(f){ clearFacet(f.key); }); }

/* ===== 事件 ===== */
el('facets').addEventListener('change', function(e){
	var t = e.target;
	if(t.dataset.f){
		var s = state.sel[t.dataset.f], i = s.indexOf(t.value);
		if(t.checked && i == -1) s.push(t.value);
		if(!t.checked && i != -1) s.splice(i, 1);
		var f = facet(t.dataset.f); s.sort(function(a, b){ return f.values.indexOf(a) - f.values.indexOf(b); });
		run(true);
	} else if(t.dataset.r){
		state.range[t.dataset.r][+t.dataset.i] = t.value === '' ? null : +t.value;
		run(true);
	}
});
el('facets').addEventListener('click', function(e){
	var m = e.target.closest('[data-mode]'), c = e.target.closest('[data-clear]');
	if(m){ state.mode[m.dataset.mf] = m.dataset.mode; run(true); }
	if(c){ clearFacet(c.dataset.clear); run(true); }
});
el('activeChips').addEventListener('click', function(e){
	var b = e.target.closest('.achip'); if(!b) return;
	if(b.id == 'chipClearAll') clearAll(); else clearFacet(b.dataset.rm);
	run();
});
el('clearAll').addEventListener('click', function(){ clearAll(); run(true); });
el('q').addEventListener('input', function(){ state.q = this.value; el('searchbox').classList.toggle('has', !!this.value); runLater(); });
el('q').addEventListener('keydown', function(e){ if(e.key == 'Enter'){ this.blur(); run(); } });
el('clearText').addEventListener('click', function(){ el('q').value = state.q = ''; el('searchbox').classList.remove('has'); run(); });
el('sort').addEventListener('change', function(){ state.sort = this.value; state.dir = 1; run(); });
el('dir').addEventListener('click', function(){ state.dir = -state.dir; run(); });
el('shareBtn').addEventListener('click', function(){
	var b = this;
	(navigator.clipboard ? navigator.clipboard.writeText(location.href) : Promise.reject()).then(function(){ b.textContent = '✓'; }, function(){ prompt('網址', location.href); }).then(function(){ setTimeout(function(){ b.textContent = '🔗'; }, 1200); });
});
el('filterBtn').addEventListener('click', function(){ renderFacets(); openSheet('filterSheet'); });
new IntersectionObserver(function(en){ if(en[0].isIntersecting) renderMore(); }, {rootMargin: '800px'}).observe(el('sentinel'));

var openStack = [];
function openSheet(id){ var s = el(id); if(!s.classList.contains('open')){ s.classList.add('open'); openStack.push(id); history.pushState({sheet: id}, '', location.href); document.body.style.overflow = 'hidden'; } }
function closeTop(){ var id = openStack.pop(); if(id) el(id).classList.remove('open'); if(!openStack.length) document.body.style.overflow = ''; }
window.addEventListener('popstate', closeTop);
document.querySelectorAll('[data-close]').forEach(function(b){ b.addEventListener('click', function(){ if(openStack.length) history.back(); }); });

function applyTheme(){ var t = localStorage.getItem(THEME_KEY); if(t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; }
el('themeBtn').addEventListener('click', function(){
	var dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme == 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
	localStorage.setItem(THEME_KEY, dark ? 'light' : 'dark'); applyTheme();
});

/* ===== 詳情 ===== */
function infoTable(c){
	var rows = [], two = c[RANGE2] !== '' || c[DAMAGE2] !== '';
	function r(label, val){ if(val !== '' && val != null) rows.push('<tr><th>' + label + '</th><td>' + val + '</td></tr>'); }
	function chip(hex, t){ return '<i class="color-chip" style="background:' + hex + '"></i>' + esc(t); }
	function pair(a, b){ return a === '' ? '' : esc(a) + (two ? '　<small>傘開</small> ' + esc(b || '—') : ''); }
	r('卡號', esc(officialNo(c)));
	r('卡名', '<b>' + esc(lang() == 'TW' && c[NAMEZH] ? c[NAMEZH] : c[NAME]) + '</b>');
	r('メガミ', isExtra(c) ? chip(megamiOf(c).hex, megamiOf(c).name) : ownersOf[c[ID]].map(function(v){ return chip(megamiByNo[vNo(v)].hex, variantName(v)); }).join('<br>'));
	r('種類', (isExtra(c) ? '追加札' : isSpecial(c) ? SPECIAL : NORMAL) + (c[TYPE] ? '　' + chip(TYPE_HEX[c[TYPE]] || '#777', c[TYPE]) : '') + (c[SUB] ? ' / ' + chip(SUB_HEX[c[SUB]], c[SUB]) : ''));
	r('適正距離', pair(c[RANGE], c[RANGE2])); r('傷害', pair(c[DAMAGE], c[DAMAGE2]));
	r('納', c[CAPACITY] === '' ? '' : c[CAPACITY] + (c[GROW] !== '' ? '　生育 ' + c[GROW] : '')); r('消費', c[COST] === '' ? '' : esc(c[COST]));
	if(c[FROM]) r('取得方式', esc(cardById[c[FROM]][NAME]));
	var txt = lang() == 'TW' && c[TEXTZH] ? c[TEXTZH] : c[TEXT];
	rows.push('<tr><td colspan="2">' + (formatText(txt) || '<span class="note">（無效果）</span>') + '</td></tr>');
	return '<table class="info">' + rows.join('') + '</table>';
}
function exGrid(list){
	return '<div class="exgrid">' + list.map(function(c){ return '<button data-ex="' + c[ID] + '"><img loading="lazy" src="' + esc(thumb(c)) + '" alt="">' + esc(c[NAME]) + '</button>'; }).join('') + '</div>';
}
document.addEventListener('click', function(e){ var b = e.target.closest('[data-ex]'); if(b) showDetail(-1, cardById[b.dataset.ex]); });
// idx = -1：卡片不在目前搜尋結果中 (從牌組開啟)
function showDetail(idx, card){
	currentIdx = idx;
	var d = card || results[idx], ex = extraData.filter(function(c){ return c !== d && rootOf(c) === d; }), root = isExtra(d) ? rootOf(d) : null;
	el('detailTitle').textContent = d[NAME];
	var cm = localStorage.getItem(d[ID] + CMT) || '';
	el('detailBody').innerHTML =
		'<div class="navrow"><button class="btn" id="prevCard"' + (idx <= 0 ? ' disabled' : '') + '>‹ 上一張</button>' +
		'<span class="note">' + (idx < 0 ? '不在搜尋結果中' : (idx + 1) + ' / ' + results.length) + '</span>' +
		'<button class="btn" id="nextCard"' + (idx < 0 || idx >= results.length - 1 ? ' disabled' : '') + '>下一張 ›</button></div>' +
		'<img class="detail-img" id="detailImg" src="' + esc(thumb(d)) + '" alt="' + esc(d[ID]) + '">' +
		(isExtra(d) ? '' : deckRowHtml()) +
		infoTable(d) +
		(ex.length ? '<h3 class="note">這張卡帶來的追加札</h3>' + exGrid(ex) : '') + (root ? '<h3 class="note">來源的卡</h3>' + exGrid([root]) : '') +
		'<div class="comment"><h3>註解（與 deckeditor 共用，可被關鍵字搜尋）</h3><textarea id="comment">' + esc(cm) + '</textarea>' +
		'<button class="btn" id="saveComment">更新</button></div>';
	el('detailBody').scrollTop = 0;
	wireDetailDeck(d);
	el('prevCard').onclick = function(){ if(idx > 0) showDetail(idx - 1); };
	el('nextCard').onclick = function(){ if(idx < results.length - 1) showDetail(idx + 1); };
	el('saveComment').onclick = function(){
		var v = el('comment').value;
		if(v != '') localStorage.setItem(d[ID] + CMT, v); else localStorage.removeItem(d[ID] + CMT);
		this.textContent = '已儲存 ✓'; var b = this; setTimeout(function(){ b.textContent = '更新'; }, 1200);
	};
	openSheet('detailSheet');
}
/* ===== 組牌（規則與卡池在 common.js；牌組清單、Deck Code 與 ../index.html 共用） ===== */
var DECK_KEY = 'sakurasearch_deck', NAMES_KEY = 'SAKURADeckNameList', ZONES = ['normal', 'special'], ZLABEL = {normal: NORMAL, special: SPECIAL}, ZMAX = ZONE_MAX;
function codeKey(n){ return 'SAKURA_deck_' + n; }
var deck = {name: '', dirty: false, megami: [], normal: [], special: []};
function deckCount(){ return deck.normal.length + deck.special.length; }
// 目前賽制條件只選一個時照該賽制，否則全部メガミ都可以選
function deckFormat(){ return state.sel.fmt.length == 1 ? state.sel.fmt[0] : 'classic'; }
function deckAdd(c){
	var r = addToDeck(deck, c, deckFormat());
	if(!r.ok) return r.msg;
	deckChanged(); toast(r.msg ? r.msg + '，已加入：' + c[NAME] : '已加入：' + c[NAME]);
	return '';
}
function deckRemove(c){ var z = zoneOf(c); deck[z] = deck[z].filter(function(x){ return x !== c; }); deckChanged(); }
function deckCode(){ return buildDeckCode(deck); }
function loadCode(code){
	var r = parseCode(code);
	deck.megami = r.megami; deck.normal = r.normal; deck.special = r.special;
	return r;
}

/* 與 index.html 共用的牌組清單 */
function readNames(){
	var raw = localStorage.getItem(NAMES_KEY); if(!raw) return [];
	try { var j = JSON.parse(raw); if(Array.isArray(j)) return j; } catch(e){}
	return raw.split(',').filter(Boolean);
}
function writeNames(a){ localStorage.setItem(NAMES_KEY, JSON.stringify(a)); }
function persistDeck(){ try { localStorage.setItem(DECK_KEY, JSON.stringify({name: deck.name, dirty: deck.dirty, code: deckCode()})); } catch(e){} }
function toast(msg){
	var t = el('toast'); t.textContent = msg; t.classList.add('show');
	clearTimeout(toast.t); toast.t = setTimeout(function(){ t.classList.remove('show'); }, 1600);
}
// 牌組相關條件有開啟時，加減卡後重新篩選（保留捲動位置）
function refilter(){ if(state.sel.use.length || state.sel.out.length) run(true); }
function deckChanged(){ deck.dirty = true; persistDeck(); renderDock(); refreshBadges(); refreshDetailDeck(); refilter(); }
function refreshBadges(){
	document.querySelectorAll('#grid .card').forEach(function(t){
		var c = results[+t.dataset.idx]; if(!c) return;
		var n = inDeck(c, deck), b = t.querySelector('.inDeck');
		if(n){ if(!b){ b = document.createElement('span'); b.className = 'inDeck'; t.querySelector('.imgwrap').appendChild(b); } b.textContent = '✓'; }
		else if(b) b.remove();
	});
}

function renderDock(){
	el('dockName').textContent = (deck.name || '（未命名）') + (deck.dirty ? ' *' : '');
	el('dockCounts').textContent = (deck.megami.map(function(v){ return megamiByNo[vNo(v)].name + (/^A/.test(vForm(v)) ? vForm(v) : ''); }).join('＋') || '未選メガミ') + '　通 ' + deck.normal.length + '/7　切 ' + deck.special.length + '/3';
	if(!el('dockPanel').classList.contains('open')) return;
	var names = readNames();
	el('deckSel').innerHTML = '<option value="">（目前工作中的牌組）</option>' + names.map(function(n){ return '<option value="' + esc(n) + '"' + (n == deck.name ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('');
	var html = '<div class="note" style="margin:0 0 4px">點上方卡庫的卡＝加入牌組（會順便選メガミ），長按＝看詳細</div><div class="mgsel">' + [0, 1].map(megamiSelect).join('') + '</div>' +
		(deck.megami.length && !state.sel.use.length ? '<button class="btn" data-useonly style="width:100%;margin-top:4px;padding:6px">卡庫只顯示所選メガミ的卡</button>' : '') +
		deckWarnings(deck).map(function(w){ return '<div class="dwarn">⚠ ' + esc(w) + '</div>'; }).join('');
	ZONES.forEach(function(z){
		html += '<div class="dzone"><h4>' + ZLABEL[z] + ' <span>' + deck[z].length + ' / ' + ZMAX[z] + '</span></h4><div class="dgrid">' +
			(deck[z].length ? deck[z].map(function(c, i){
				return '<div class="dcard"><img loading="lazy" src="' + esc(thumb(c)) + '" alt="' + esc(c[NAME]) + '" data-z="' + z + '" data-i="' + i + '">' +
					'<div class="dbtn"><button data-dm="' + z + ':' + i + '">移除</button></div></div>';
			}).join('') : '<div class="note">尚無卡片</div>') + '</div></div>';
	});
	var ex = deckExtras(deck);
	if(ex.length) html += '<div class="dzone"><h4>追加札 <span>不佔牌組</span></h4>' + exGrid(ex) + '</div>';
	el('dockBody').innerHTML = html;
}
// 第 i 柱的選單；另一柱已選的メガミ不列
function megamiSelect(i){
	var cur = deck.megami[i] || '', other = deck.megami[1 - i], fmt = deckFormat();
	return '<select data-mg="' + i + '"><option value="">（第 ' + (i + 1) + ' 柱）</option>' + VARIANTS.filter(function(v){ return v == cur || (allowed(v, fmt) && (!other || vNo(v) != vNo(other))); }).map(function(v){
		return '<option value="' + v + '"' + (v == cur ? ' selected' : '') + '>' + esc(variantName(v)) + '</option>';
	}).join('') + '</select>';
}
function setDockOpen(open){
	el('dockPanel').classList.toggle('open', open);
	el('dockArrow').textContent = open ? '▼' : '▲';
	document.body.classList.toggle('dockOpen', open);
	if(open) renderDock();
}
el('dockBar').addEventListener('click', function(){ setDockOpen(!el('dockPanel').classList.contains('open')); });
el('dockBody').addEventListener('click', function(e){
	if(e.target.closest('[data-useonly]')){ state.sel.use = ['1']; run(); renderDock(); return; }
	var m = e.target.closest('[data-dm]'), p;
	if(m){ p = m.dataset.dm.split(':'); if(deck[p[0]][+p[1]]) deckRemove(deck[p[0]][+p[1]]); }
	else if(e.target.dataset.z){ var c = deck[e.target.dataset.z][+e.target.dataset.i]; if(c) showDetail(results.indexOf(c), c); }
});
el('dockBody').addEventListener('change', function(e){
	var i = e.target.dataset.mg; if(i == null) return;
	var v = e.target.value;
	if(v) deck.megami[Math.min(+i, deck.megami.length)] = v; else deck.megami.splice(+i, 1);
	var gone = dropUnusable(deck); sortDeck(deck);
	deckChanged();
	if(gone.length) toast('已移出不能使用的卡：' + gone.join('、'));
});
function confirmDiscard(){ return !deck.dirty || (deckCount() == 0 && !deck.megami.length) || confirm('目前牌組有未儲存的變更，要放棄嗎？'); }
function afterLoad(){ persistDeck(); renderDock(); refreshBadges(); refreshDetailDeck(); refilter(); }
el('deckSel').addEventListener('change', function(){
	var n = this.value;
	if(!n || !confirmDiscard()){ renderDock(); return; }
	loadCode(localStorage.getItem(codeKey(n)) || ''); deck.name = n; deck.dirty = false; afterLoad();
});
function saveAs(name){
	if(!name){ toast('請輸入牌組名稱'); return; }
	var names = readNames(), exist = names.indexOf(name) != -1;
	if(exist && name != deck.name && !confirm('已有同名牌組，要覆蓋嗎？')) return;
	localStorage.setItem(codeKey(name), deckCode());
	if(!exist){ names.push(name); writeNames(names); }
	deck.name = name; deck.dirty = false; persistDeck(); renderDock(); toast('已儲存「' + name + '」（index.html 也看得到）');
}
el('deckSave').addEventListener('click', function(){ if(deck.name) saveAs(deck.name); else { var n = prompt('牌組名稱'); if(n) saveAs(n.trim()); } });
el('deckSaveAs').addEventListener('click', function(){ var n = prompt('另存為（牌組名稱）', deck.name); if(n) saveAs(n.trim()); });
el('deckClear').addEventListener('click', function(){ if(!confirm('清空目前牌組？（不會刪除已儲存的牌組）')) return; deck.megami = []; deck.normal = []; deck.special = []; deck.name = ''; deck.dirty = false; afterLoad(); });
if(el('deckDelete')) el('deckDelete').addEventListener('click', function(){   // 刪除已儲存的牌組（與 deckeditor 主頁共用）
	var n = el('deckSel').value || deck.name, names = readNames();
	if(!n || names.indexOf(n) == -1){ toast('請先在上方選擇要刪除的已儲存牌組'); return; }
	if(!confirm('刪除已儲存的牌組「' + n + '」？\n（deckeditor 主頁也會一起刪除，無法復原）')) return;
	localStorage.removeItem((typeof GAME !== 'undefined' && GAME.codeKey) ? GAME.codeKey(n) : n);
	writeNames(names.filter(function(x){ return x != n; }));
	if(deck.name == n){ deck.name = ''; deck.dirty = ZONES.some(function(z){ return deck[z].length; }); persistDeck(); }
	renderDock(); toast('已刪除「' + n + '」');
});
function openCode(imp){
	el('codeTitle').textContent = imp ? '匯入牌組' : 'Deck Code';
	el('codeText').value = imp ? '' : deckCode();
	el('codeText').readOnly = !imp;
	el('codeText').placeholder = imp ? 'megami,01-O,06-A1\nnormal,01-O-N1,...\nspecial,01-O-S1,...\n\n也可貼卡名清單（一行一張，日文或中文）' : '';
	el('codeCopy').textContent = '複製';
	el('codeCopy').hidden = imp; el('codeLoad').hidden = !imp;
	openSheet('codeSheet');
}
el('deckCopy').addEventListener('click', function(){ openCode(false); });
el('codeCopy').addEventListener('click', function(){
	var t = el('codeText'), b = this; t.select();
	(navigator.clipboard ? navigator.clipboard.writeText(t.value) : Promise.reject()).then(function(){ b.textContent = '已複製 ✓'; }, function(){ try { document.execCommand('copy'); b.textContent = '已複製 ✓'; } catch(e){ toast('請手動複製'); } });
});
el('deckImport').addEventListener('click', function(){ openCode(true); });
el('codeLoad').addEventListener('click', function(){
	var code = el('codeText').value; if(!code.trim()) return;
	if(!confirmDiscard()) return;
	var r = loadCode(code); deck.name = ''; deck.dirty = true; afterLoad();
	if(openStack.length) history.back();
	toast(loadMessage(r) || '已匯入 ' + deckCount() + ' 張');
});
(function restoreDeck(){
	try { var s = JSON.parse(localStorage.getItem(DECK_KEY) || 'null'); if(s){ loadCode(s.code); deck.name = s.name || ''; deck.dirty = !!s.dirty; } } catch(e){}
	renderDock();
})();

/* 卡庫：牌組列收起＝點卡看詳細；展開＝點卡加入牌組、長按看詳細 */
(function(){
	var timer = null, fired = false;
	function dockOpen(){ return el('dockPanel').classList.contains('open'); }
	function clear(){ clearTimeout(timer); timer = null; }
	el('grid').addEventListener('pointerdown', function(e){
		var t = e.target.closest('.card'); if(!t || !dockOpen() || e.button === 2) return;
		fired = false; clear();
		timer = setTimeout(function(){ fired = true; showDetail(+t.dataset.idx); }, 1000);
	});
	['pointerup','pointerleave','pointercancel','pointermove'].forEach(function(ev){ el('grid').addEventListener(ev, clear); });
	el('grid').addEventListener('contextmenu', function(e){ if(dockOpen() && e.target.closest('.card')) e.preventDefault(); });
	el('grid').addEventListener('click', function(e){
		var t = e.target.closest('.card'); if(!t) return;
		if(fired){ fired = false; return; }
		if(dockOpen()){ var r = deckAdd(results[+t.dataset.idx]); if(r) toast(r); return; }
		showDetail(+t.dataset.idx);
	});
})();

/* 詳情頁的加入／移除 */
var detailCard = null;
function deckRowHtml(){ return '<div class="deckrow"><button class="btn" id="dkMinus">移除</button><span id="dkInfo"></span><button class="btn primary" id="dkPlus">＋ 加入牌組</button></div>'; }
function refreshDetailDeck(){
	if(!detailCard || !el('dkInfo')) return;
	var z = zoneOf(detailCard), has = inDeck(detailCard, deck);
	el('dkInfo').textContent = has ? '已在牌組中' : ZLABEL[z] + ' ' + deck[z].length + ' / ' + ZMAX[z];
	el('dkMinus').disabled = !has; el('dkPlus').disabled = has;
}
function wireDetailDeck(d){
	detailCard = d;
	if(!el('dkPlus')) return;
	el('dkPlus').onclick = function(){ var r = deckAdd(d); if(r) toast(r); };
	el('dkMinus').onclick = function(){ deckRemove(d); };
	refreshDetailDeck();
}

/* ===== 安裝 App / service worker ===== */
var deferredPrompt = null;
// 安裝 App：瀏覽器支援時直接跳出安裝視窗；不支援（iPhone Safari 等）或已被關過時，顯示手動安裝步驟
(function(){
  var btn = el('installBtn'); if(!btn) return;
  var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  if(standalone){ btn.hidden = true; return; }
  window.addEventListener('beforeinstallprompt', function(e){ e.preventDefault(); deferredPrompt = e; });
  window.addEventListener('appinstalled', function(){ deferredPrompt = null; btn.hidden = true; });
  btn.addEventListener('click', function(){
    if(deferredPrompt){
      var p = deferredPrompt; deferredPrompt = null; p.prompt();
      if(p.userChoice) p.userChoice.then(function(r){ if(r && r.outcome == 'accepted') btn.hidden = true; });
      return;
    }
    showInstallHelp();
  });
  function showInstallHelp(){
    var ua = navigator.userAgent;
    var ios = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    var android = /Android/.test(ua);
    var steps, note = '';
    if(ios){
      steps = ['用 Safari 開啟這一頁', '點下方工具列的「分享」按鈕（方框加向上箭頭）', '往下找到「加入主畫面」，再點「新增」'];
      note = 'iOS 16.4 以上的 Chrome／Edge 也可從分享選單加入主畫面。';
    } else if(android){
      steps = ['用 Chrome 開啟這一頁', '點右上角的「⋮」選單', '選「安裝應用程式」或「加到主畫面」，再點「安裝」'];
      note = '若選單裡沒有這個選項，可能已經安裝過了，請到手機主畫面或應用程式列表找。';
    } else {
      steps = ['用 Chrome 或 Edge 開啟這一頁', '點網址列右側的「安裝」圖示', '或從右上角選單選「投放、儲存及分享」→「安裝網頁應用程式」（Edge：「應用程式」→「安裝此網站為應用程式」）'];
      note = 'macOS Safari 可用選單「檔案」→「加入 Dock」。';
    }
    var box = el('installHelp');
    if(!box){
      box = document.createElement('div'); box.id = 'installHelp';
      box.addEventListener('click', function(e){ if(e.target === box || e.target.className == 'close') box.hidden = true; });
      document.body.appendChild(box);
    }
    box.innerHTML = '<div class="box" role="dialog" aria-label="安裝 App"><h3>安裝 App</h3><ol>' +
      steps.map(function(s){ return '<li>' + s + '</li>'; }).join('') + '</ol>' +
      (note ? '<p>' + note + '</p>' : '') + '<button class="close" type="button">知道了</button></div>';
    box.hidden = false;
  }
})();
if('serviceWorker' in navigator) window.addEventListener('load', function(){ navigator.serviceWorker.register('sw.js'); });
window.__proto = {state: state, compute: compute, run: run, parseQuery: parseQuery, deck: deck, deckAdd: deckAdd, deckRemove: deckRemove, deckCode: deckCode, loadCode: loadCode, saveAs: saveAs, readNames: readNames, showDetail: showDetail};
fromURL(); el('q').value = state.q; el('searchbox').classList.toggle('has', !!state.q);
/* ===== 語言 (JP／TW)：效果文字（與卡名）依目前語言顯示，沒有中文時顯示日文 ===== */
function applyLang(){ document.querySelectorAll('#langSeg button').forEach(function(b){ b.classList.toggle('on', b.dataset.lang == lang()); }); }
document.querySelectorAll('#langSeg button').forEach(function(b){ b.addEventListener('click', function(){
	localStorage.setItem(LANG_KEY, b.dataset.lang); applyLang(); run(true);
	if(el('detailSheet').classList.contains('open') && currentIdx >= 0) showDetail(currentIdx);
}); });
applyLang();
applyTheme(); run();
})();

/* ===== 卡片詳細：左右滑切換上一張／下一張（手機） ===== */
(function(){
	var body = document.getElementById('detailBody'); if(!body) return;
	var sx = 0, sy = 0, st = 0, track = false;
	function scrollsSideways(node){   // 從手指位置往上找：有可以左右捲動的區塊（例如異圖列）就交給它，不切換卡片
		for(; node && node !== body; node = node.parentElement){
			if(node.scrollWidth > node.clientWidth + 1){ var ox = getComputedStyle(node).overflowX; if(ox == 'auto' || ox == 'scroll') return true; }
		}
		return false;
	}
	body.addEventListener('touchstart', function(e){
		track = e.touches.length == 1 && !e.target.closest('input, textarea, select') && !scrollsSideways(e.target);
		if(!track) return;
		sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now();
	}, {passive: true});
	body.addEventListener('touchmove', function(e){ if(track && e.touches.length > 1) track = false; }, {passive: true});
	body.addEventListener('touchend', function(e){
		if(!track) return; track = false;
		var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
		if(Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5 || Date.now() - st > 800) return;   // 要夠長、夠水平、夠快
		var b = document.getElementById(dx < 0 ? 'nextCard' : 'prevCard');   // 往左滑＝下一張、往右滑＝上一張
		if(b && !b.disabled) b.click();
	}, {passive: true});
})();

/* ===== 卡圖讀取失敗自動重試（手機快速捲動時，官網圖片偶爾會載入失敗） =====
 * 只處理搜尋結果的卡圖與詳細頁大圖：失敗後隔 1.5／4／8 秒重試；仍失敗就等它下次捲回畫面時再試。 */
(function(){
	var DELAYS = [1500, 4000, 8000];
	function target(img){ return img && img.tagName === 'IMG' && img.closest && (img.closest('#grid') || img.id === 'detailImg'); }
	function withRetry(url, n){
		if(/^data:/.test(url)) return url;
		var base = url.replace(/([?&])_r=\d+(&|$)/, function(m, a, b){ return b ? a : ''; });
		return base + (base.indexOf('?') == -1 ? '?' : '&') + '_r=' + n;
	}
	var io = ('IntersectionObserver' in window) ? new IntersectionObserver(function(en){
		en.forEach(function(e){
			if(!e.isIntersecting) return;
			io.unobserve(e.target);
			var img = e.target; img._retryN = 0;
			img.setAttribute('src', withRetry(img._retryOrig || img.getAttribute('src'), Date.now() % 100000));
		});
	}, {rootMargin: '200px'}) : null;
	document.addEventListener('error', function(e){
		var img = e.target;
		if(!target(img)) return;
		var failed = img.getAttribute('src') || '';
		if(!failed) return;   // 取消讀取（src 被拿掉）不算失敗
		setTimeout(function(){
			if(!img.isConnected || (img.getAttribute('src') || '') !== failed) return;   // 已換成別的圖（例如縮圖改原圖、切換到下一張）就不管
			var n = img._retryN || 0;
			if(!img._retryOrig) img._retryOrig = failed;
			if(n < DELAYS.length){
				img._retryN = n + 1;
				setTimeout(function(){
					if(img.isConnected && (img.getAttribute('src') || '') === failed) img.setAttribute('src', withRetry(img._retryOrig, n + 1));
				}, DELAYS[n]);
			} else if(io){ io.observe(img); }
		}, 0);
	}, true);
	document.addEventListener('load', function(e){ var img = e.target; if(target(img)){ img._retryN = 0; img._retryOrig = null; } }, true);
})();

/* ===== 卡圖依捲動位置優先讀取 =====
 * 搜尋結果的卡圖先不給 src，進入畫面（上下各預留 300px）才開始讀；
 * 快速捲過、還沒讀完就離開畫面的卡圖會取消讀取，讓頻寬留給目前看得到的卡。 */
(function(){
	var grid = document.getElementById('grid');
	if(!grid || !('IntersectionObserver' in window) || !('MutationObserver' in window)) return;
	var io = new IntersectionObserver(function(entries){
		entries.forEach(function(e){
			var img = e.target, want = img.getAttribute('data-src');
			if(e.isIntersecting){
				if(want){ img.setAttribute('src', want); img.removeAttribute('data-src'); }
			} else if(!img.complete && img.getAttribute('src')){   // 還沒讀完就捲走：取消，回到畫面時再讀
				img.setAttribute('data-src', img.getAttribute('src'));
				img.removeAttribute('src');
			}
		});
	}, {rootMargin: '300px 0px'});
	function adopt(img){
		if(img.__vis) return; img.__vis = true;
		var s = img.getAttribute('src');
		if(s){ img.setAttribute('data-src', s); img.removeAttribute('src'); }
		io.observe(img);
	}
	function scan(node){
		if(node.nodeType != 1) return;
		if(node.tagName == 'IMG') adopt(node);
		else node.querySelectorAll('img').forEach(adopt);
	}
	scan(grid);
	new MutationObserver(function(ms){
		ms.forEach(function(m){
			m.addedNodes.forEach(scan);
			m.removedNodes.forEach(function(n){ if(n.nodeType == 1) (n.tagName == 'IMG' ? [n] : n.querySelectorAll('img')).forEach(function(i){ io.unobserve(i); }); });
		});
	}).observe(grid, {childList: true, subtree: true});
})();
