/*
	index.html 與 search/index.html 共用：常數、卡片索引、眼前構築的卡池與規則、卡圖、效果文字、Deck Code
	(先載入 card_info.js 再載入本檔)
*/

const MEGAMI_MAX = 2;
const NORMAL_MAX = 7;
const SPECIAL_MAX = 3;
const ZONE_MAX = { normal: NORMAL_MAX, special: SPECIAL_MAX };
const SLOTS = ["N1", "N2", "N3", "N4", "N5", "N6", "N7", "S1", "S2", "S3", "S4"];

const TYPE_LIST = ["攻撃", "行動", "付与", "不定"];
const TYPE_HEX = { "攻撃": "#c0392b", "行動": "#3b56b0", "付与": "#2e8b57", "不定": "#777777", "TransForm": "#5c7288" };
const SUB_LIST = ["対応", "全力"];
const SUB_HEX = { "対応": "#8e44ad", "全力": "#b08d1a" };
const FORM_LIST = ["O", "O1", "O2", "O3", "A1", "A2", "AA1"];	// O1～O3＝イニル三姉妹

// 賽制：完全戦＝再演全部、起源戦＝再演的原版、古典戦＝完全戦＋再演沒有的新幕メガミ
const FORMAT_LIST = [["full", "完全戦"], ["origin", "起源戦（只有原版）"], ["classic", "古典戦（＋新幕）"]];
function allowed(v, format)
{
	if(format == "classic") return true;
	return !megamiByNo[vNo(v)].classic && (format != "origin" || vForm(v) == "O");
}
// 牌組在目前賽制不能用時，改用哪個賽制
function formatFor(vs, format)
{
	return [format, "full", "classic"].filter(function(f) { return vs.every(function(v) { return allowed(v, f); }); })[0];
}

// 『合奏』是サイネ『第二章』與トコヨ『旅芸人』共用的一張卡，兩柱合計只有 1 張
const SHARED = { "04-A1-N4": "02-A1-N1" };

// ヤツハ的アナザー版會拿掉原版的 4 張切札，只有自己的 1 張 (新幕總合規則附則)
const REMOVED = { "16-A1": ["S1", "S2", "S3"], "16-AA1": ["S1", "S2", "S3"] };

// 效果關鍵字：[名稱, 比對用正規式(日文效果)]
const KEYWORD_LIST = [
	["対応不可", /対応不可/], ["不可避", /不可避/], ["超克", /超克/], ["距離拡大", /距離拡大/], ["距離縮小", /距離縮小/], ["終端", /終端/], ["隙", /(^|\n)隙/],
	["再起", /【再起】/], ["即再起", /【即再起】/], ["使用済", /【使用済】|【使用時\/使用済】/], ["設置", /(^|[\s\n])設置/], ["畏縮", /畏縮/], ["集中力", /集中力/], ["基本動作", /基本動作/],
	["伏せ札", /伏せ札/], ["捨て札", /捨て札/], ["ライフを動かす", /ライフ(→|⇔|↔)|→(自|相)ライフ|ライフに\d+ダメージ/], ["封印", /封印/],
	["開花", /開花/], ["鏡映", /鏡映/], ["順風", /順風/], ["逆風", /逆風/], ["剣舞", /剣舞/], ["禁忌", /禁忌/], ["偽証", /偽証/], ["投資券", /投資券/], ["裂傷", /裂傷/], ["照準", /照準/], ["共鳴", /共鳴/]
];

var megamiByNo = {};
var cardById = {};		// 含追加札
var cardByName = {};	// 日文名／中文名 → 卡 (重名的不放)
var ownersOf = {};		// 卡號 → 能使用這張卡的形態 ["01-O", "01-A1", ...]
var VARIANTS = [];		// 全部形態 "01-O"

function nameKey(s) { return String(s).normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim(); }
function vNo(v) { return v.slice(0, 2); }
function vForm(v) { return v.slice(3); }

// 一柱可選的卡 (通常札 7＋切札 4)：アナザー版把同編號的卡換掉，其餘沿用原版
function poolOf(v)
{
	return SLOTS.filter(function(s) { return !REMOVED[v] || REMOVED[v].indexOf(s) == -1; }).map(function(s) {
		var key = v + "-" + s;
		return cardById[SHARED[key] || key] || cardById[vNo(v) + "-O-" + s];
	});
}

(function() {
	megamiData.forEach(function(m) {
		megamiByNo[m.no] = m;
		FORM_LIST.forEach(function(f) { if(m.forms[f]) VARIANTS.push(m.no + "-" + f); });
	});
	cardData.concat(extraData).forEach(function(c) { cardById[c[ID]] = c; ownersOf[c[ID]] = []; });
	VARIANTS.forEach(function(v) { poolOf(v).forEach(function(c) { ownersOf[c[ID]].push(v); }); });
	var dup = {};
	cardData.forEach(function(c) {
		[c[NAME], c[NAMEZH]].map(nameKey).filter(function(k, i, a) { return a.indexOf(k) == i; }).forEach(function(k) {
			if(cardByName[k]) dup[k] = true;
			cardByName[k] = c;
		});
	});
	for(var k in dup) delete cardByName[k];
})();

function escapeHtml(s)
{
	return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function isExtra(c) { return !/^\d\d-\w+-[NS]\d$/.test(c[ID]); }
function isNA(c) { return c[IMG].indexOf("na_") == 0; }
function isSpecial(c) { return /-S\d/.test(c[ID]); }
function zoneOf(c) { return isSpecial(c) ? "special" : "normal"; }
function slotOf(c) { return c[ID].split("-")[2]; }
function formOf(c) { return c[ID].split("-")[1]; }
function megamiOf(c) { return megamiByNo[c[ID].slice(0, 2)]; }
function keywordsOf(c) { return KEYWORD_LIST.filter(function(k) { return k[1].test(c[TEXT]); }).map(function(k) { return k[0]; }); }

// 官方卡號 (卡面印的編號)
function officialNo(c)
{
	if(c[ID] == "02-A1-N1") return "RE-02/04-saine/tokoyo-A1-N-1/4";
	if(isNA(c)) return "NA-" + c[IMG].split("/")[1].slice(3).replace(/_/g, "-").toUpperCase();
	var p = c[IMG].split("_");
	return "RE-" + p[0] + "-" + p[1] + "-" + p.slice(2).join("-").toUpperCase();
}

// "ユリナ（刀）"、"ユリナA1『第一章』（古刀）"
function variantName(v, zh)
{
	var m = megamiByNo[vNo(v)], f = m.forms[vForm(v)];
	var t = vForm(v) == "O" ? "" : /^O/.test(vForm(v)) ? "・" + f[0] : vForm(v) + "『" + f[0] + "』";
	return (zh ? m.zh : m.name) + t + "（" + (zh ? f[2] : f[1]) + "）";
}

/* ========================================================= */
/*  適正距離                                                   */
/* ========================================================= */

// "3-4"、"1,3,5"、"2" → [3,4]
function rangeSet(r)
{
	var out = [];
	String(r || "").split(",").forEach(function(p) {
		var m = p.match(/^(\d+)(?:-(\d+))?$/);
		if(m) for(var i = +m[1]; i <= +(m[2] || m[1]); i++) out.push(i);
	});
	return out;
}
// 傘開・傘閉的距離都算
function cardRange(c) { return rangeSet(c[RANGE]).concat(rangeSet(c[RANGE2])).filter(function(x, i, a) { return a.indexOf(x) == i; }); }

/* ========================================================= */
/*  卡圖 (外連官網；讀不到時改用文字卡)                          */
/* ========================================================= */

var placeholderCache = {};
var failedImg = {};	// 圖檔名 → true
var srcCard = {};

// 新幕舊官網會把手機的請求全部轉到手機版網站 (sp/)，電腦的則相反，兩邊的圖檔路徑不同。
// 先依裝置猜，讀不到就換另一邊，並記住讀得到的那邊
const IMG_BASE_NA_SP = "https://main-bakafire.ssl-lolipop.jp/furuyoni/sp/na/list/card_image/";
const NA_ROMAJI = { "14": "honoka", "16": "yatsuha", "17": "hatsumi", "18": "mizuki", "20": "kanawe", "21": "kamuwi", "22": "renri", "23": "akina", "24": "shisui", "25": "misora", "26": "innealra" };
var naSp = /iPhone|iPod|iPad|Android|Mobile/i.test(navigator.userAgent);

function imgUrl(card, sp)
{
	if(!isNA(card)) return IMG_BASE + card[IMG] + ".webp";
	if(!sp) return IMG_BASE_NA + card[IMG] + ".png";
	if(card[ID] == "22-O-S4KI") return IMG_BASE_NA_SP + "na_22_kiriko_o_s_4.png";
	return IMG_BASE_NA_SP + card[IMG].split("/")[1].replace(/^na_(\d\d)/, function(m, no) { return m + "_" + NA_ROMAJI[no]; }) + ".png";
}

function cardImgSrc(card)
{
	if(!card) return "img/empty.jpg";
	if(failedImg[card[IMG]]) return makePlaceholder(card);
	var src = imgUrl(card, naSp);
	srcCard[src] = card;
	return src;
}

// 失敗時隔一下重試 (舊官網一次讀太多張會斷線；新幕的圖每次換另一邊的路徑)，仍失敗才換文字卡
const IMG_RETRY = 4;
document.addEventListener('error', function(e) {
	var img = e.target;
	if(!img || img.tagName !== 'IMG') return;
	var src = img.getAttribute('src') || "", card = srcCard[src];
	if(!card) return;
	if(failedImg[card[IMG]]) { img.setAttribute('src', makePlaceholder(card)); return; }
	img._try = img._tryCard === card ? img._try + 1 : 1;
	img._tryCard = card;
	if(img._try > IMG_RETRY)
	{
		failedImg[card[IMG]] = true;
		img.setAttribute('src', makePlaceholder(card));
		return;
	}
	var next = isNA(card) ? imgUrl(card, src.indexOf(IMG_BASE_NA_SP) != 0) : src;
	srcCard[next] = card;
	// 第一次失敗多半是路徑不對，馬上換；之後才拉開間隔
	setTimeout(function() { if(img.getAttribute('src') == src) img.setAttribute('src', next); }, isNA(card) && img._try == 1 ? 0 : 300 * img._try + Math.random() * 700);
}, true);

document.addEventListener('load', function(e) {
	var src = e.target && e.target.tagName === 'IMG' ? e.target.getAttribute('src') || "" : "";
	if(src.indexOf(IMG_BASE_NA_SP) == 0) naSp = true;
	else if(src.indexOf(IMG_BASE_NA) == 0) naSp = false;
}, true);

function makePlaceholder(card)
{
	if(placeholderCache[card[ID]]) return placeholderCache[card[ID]];
	var t = function(y, fs, fill, s) { return "<text x='187' y='" + y + "' font-size='" + fs + "' font-family='sans-serif' font-weight='bold' text-anchor='middle' fill='" + fill + "'>" + escapeHtml(s) + "</text>"; };
	var lines = [];
	card[TEXT].split("\n").forEach(function(p) { lines = lines.concat(p.match(/.{1,20}/g) || []); });
	var stat = [card[RANGE] ? "間合 " + card[RANGE] : "", card[DAMAGE], card[CAPACITY] !== "" ? "納 " + card[CAPACITY] : "", card[COST] !== "" ? "消費 " + card[COST] : ""].filter(function(s) { return s; }).join("　");
	var svg = "<svg xmlns='http://www.w3.org/2000/svg' width='374' height='522' viewBox='0 0 374 522'>" +
		"<rect width='374' height='522' rx='18' fill='#f4f1ec'/><rect x='8' y='8' width='358' height='506' rx='13' fill='none' stroke='" + (TYPE_HEX[card[TYPE]] || "#777") + "' stroke-width='6'/>" +
		"<rect x='22' y='22' width='330' height='84' rx='9' fill='" + megamiOf(card).hex + "'/>" +
		t(66, Math.min(34, Math.floor(320 / Math.max(card[NAME].length, 1))), "#fff", card[NAME]) + t(95, 18, "#fff", megamiOf(card).name + (isSpecial(card) ? "・切札" : "")) +
		t(138, 24, "#222", card[TYPE] + (card[SUB] ? "/" + card[SUB] : "")) + t(172, 24, "#222", stat);
	lines.slice(0, 13).forEach(function(l, i) { svg += "<text x='24' y='" + (208 + i * 22) + "' font-size='16' font-family='sans-serif' fill='#222'>" + escapeHtml(l) + "</text>"; });
	svg += "</svg>";
	return placeholderCache[card[ID]] = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg).replace(/'/g, "%27");
}

/* ========================================================= */
/*  構築規則                                                   */
/* ========================================================= */
/* 双掌繚乱：選番號不同的 2 柱 (原版與アナザー版番號相同，不能同時選)
 * 眼前構築：從兩柱共 22 張 (少數組合較少) 中選 通常札 7＋切札 3，每張限 1 張
 * deck = {megami: ["01-O", "03-A1"], normal: [], special: []} */

function allCards(deck) { return deck.normal.concat(deck.special); }
function inDeck(c, deck) { return allCards(deck).indexOf(c) != -1; }
function deckPool(deck)
{
	var out = [];
	deck.megami.forEach(function(v) { poolOf(v).forEach(function(c) { if(out.indexOf(c) == -1) out.push(c); }); });
	return out;
}

// 追加札最初是由哪張卡帶來的 (追加札再帶出追加札時往上找)；メガミ固有的回傳 null
function rootOf(c)
{
	while(c && isExtra(c)) c = c[FROM] ? cardById[c[FROM]] : null;
	return c;
}

// 選了某形態時會用到的追加札 (由可選的卡帶來的，或メガミ固有的)
function extrasOf(v)
{
	var pool = poolOf(v), no = vNo(v), form = vForm(v);
	return extraData.filter(function(c) {
		var f = formOf(c), root = rootOf(c);
		if(c[ID].slice(0, 2) != no) return false;
		if(f != form && f != "O" && !(form == "AA1" && f == "A1")) return false;	// 『自我』ヤツハ也用『完全態』的卡
		if(root) return pool.indexOf(root) != -1;
		return !(no == "11" && form == "A1" && f == "O") || slotOf(c) == "TF2";	// TransForm 01、03 換成 A1-01、03、04
	});
}

// 牌組實際會用到的追加札
function deckExtras(deck)
{
	var out = [];
	deck.megami.forEach(function(v) { out = out.concat(extrasOf(v).filter(function(c) { var r = rootOf(c); return !r || inDeck(r, deck); })); });
	return out;
}

// 點已選的＝取消；同一柱的其他形態＝切換；已選 2 柱時要先取消。回傳 {error} 或 {gone: 移出的卡名}
function toggleVariant(deck, v)
{
	var i = deck.megami.findIndex(function(x) { return vNo(x) == vNo(v); });
	if(i != -1 && deck.megami[i] == v) deck.megami.splice(i, 1);
	else if(i != -1) deck.megami[i] = v;
	else if(deck.megami.length >= MEGAMI_MAX) return { error: "已選 2 柱，請先取消其中一柱", gone: [] };
	else deck.megami.push(v);
	return { gone: dropUnusable(deck) };
}

// 移出兩柱卡池裡沒有的卡
function dropUnusable(deck)
{
	var pool = deckPool(deck), gone = [];
	["normal", "special"].forEach(function(z) {
		deck[z] = deck[z].filter(function(c) { if(pool.indexOf(c) != -1) return true; gone.push(c[NAME]); return false; });
	});
	return gone;
}

// 換賽制：不能用的形態改成原版，沒有就取消。回傳移出的卡名
function applyFormat(deck, format)
{
	deck.megami = deck.megami.map(function(v) { return allowed(v, format) ? v : vNo(v) + "-O"; }).filter(function(v) { return allowed(v, format); });
	return dropUnusable(deck);
}

// 加入一張卡；該メガミ還沒選而且有空位時順便選上。回傳 {ok, msg}
function addToDeck(deck, c, format)
{
	var msg = "";
	if(!isExtra(c) && deckPool(deck).indexOf(c) == -1)
	{
		var owners = ownersOf[c[ID]].filter(function(v) { return allowed(v, format); });
		var free = owners.filter(function(v) { return !deck.megami.some(function(d) { return vNo(d) == vNo(v); }); });
		if(!owners.length) return { ok: false, msg: c[NAME] + " 在目前賽制不能使用" };
		if(!free.length) return { ok: false, msg: c[NAME] + " 需要 " + owners.map(function(v) { return variantName(v); }).join("／") + "，請先切換形態" };
		if(deck.megami.length >= MEGAMI_MAX) return { ok: false, msg: "已選 2 柱，不能放入 " + variantName(free[0]) + " 的卡" };
		if(deck[zoneOf(c)].length < ZONE_MAX[zoneOf(c)]) { deck.megami.push(free[0]); msg = "已選擇 " + variantName(free[0]); }
	}
	var why = limitReason(c, deck);
	if(why) return { ok: false, msg: why };
	deck[zoneOf(c)].push(c);
	sortDeck(deck);
	return { ok: true, msg: msg };
}

// 不能放的理由；可以放回傳 ""
function limitReason(c, deck)
{
	if(isExtra(c)) return "追加札不能在眼前構築選擇";
	if(inDeck(c, deck)) return c[NAME] + " 已在牌組中（每張限 1 張）";
	var z = zoneOf(c);
	if(deck[z].length >= ZONE_MAX[z]) return (z == "normal" ? "通常札" : "切札") + "已滿 " + ZONE_MAX[z] + " 張，請先移出";
	return "";
}

function deckWarnings(deck)
{
	var w = [];
	if(!deck.megami.length) return w;
	if(deck.megami.length < MEGAMI_MAX) w.push("還要再選 1 柱メガミ");
	if(deck.megami.indexOf("02-A1") != -1 && deck.megami.indexOf("04-A1") != -1) w.push("『合奏』是サイネ『第二章』與トコヨ『旅芸人』共用的卡，兩柱合計只有 1 張（可選的卡為 21 張）");
	return w;
}

function cmpCard(a, b) { return cardData.indexOf(a) - cardData.indexOf(b); }
// 牌組順序：照メガミ選擇順序 → 欄位編號
function sortDeck(deck)
{
	var pool = deckPool(deck);
	["normal", "special"].forEach(function(z) { deck[z].sort(function(a, b) { return pool.indexOf(a) - pool.indexOf(b); }); });
}

/* ========================================================= */
/*  效果文字                                                   */
/* ========================================================= */

const GEAR_HEX = { "攻": "#c0392b", "行": "#3b56b0", "付": "#2e8b57", "対": "#8e44ad", "全": "#b08d1a", "X": "#777", "Y": "#777" };

function formatText(t)
{
	var s = escapeHtml(t);
	s = s.replace(/&lt;([攻行付対全XY]+)&gt;/g, function(m, g) {
		return g.split("").map(function(k) { return "<i class='tk' style='background:" + GEAR_HEX[k] + "'>" + k + "</i>"; }).join("");
	});
	s = s.replace(/【[^】]+】/g, "<b class='timing'>$&</b>");
	s = s.replace(/\[(神算|鬼謀)\]/g, function(m, k) { return "<i class='tk' style='background:" + (k == "神算" ? "#3b56b0" : "#c0392b") + "'>" + k + "</i>"; });
	s = s.replace(/(^|\n)(閉；|閉傘：)/g, "$1<i class='tk' style='background:#5a5560'>閉</i> ").replace(/(^|\n)(開；|開傘：)/g, "$1<i class='tk' style='background:#c0392b'>開</i> ");
	return s.replace(/\n?-{2,}([^-\n]*)-{2,}(\n|$)/g, function(m, t) { return "<hr>" + (t ? "<b>" + t + "</b>\n" : ""); }).replace(/(<hr>)$/, "").replace(/\n?-{4,}\n?/g, "<hr>").replace(/\n/g, "<br>");
}

/* ========================================================= */
/*  Deck Code                                                 */
/* ========================================================= */

/*  megami,01-O,03-A1
 *  normal,01-O-N1,...
 *  special,01-O-S1,...
 * 也讀得懂每行一張的卡名 (日文或中文)。沒有 megami 行時從卡片推算 */
function buildDeckCode(deck)
{
	var ids = function(a) { return a.map(function(c) { return c[ID]; }); };
	return [["megami"].concat(deck.megami), ["normal"].concat(ids(deck.normal)), ["special"].concat(ids(deck.special))].map(function(r) { return r.join(","); }).join("\n");
}

function parseCode(text)
{
	var r = { megami: [], normal: [], special: [], unknown: [], dropped: [] }, cards = [];
	var addMegami = function(v) {
		if(r.megami.indexOf(v) != -1) return true;
		if(r.megami.length >= MEGAMI_MAX || r.megami.some(function(x) { return vNo(x) == vNo(v); })) return false;
		r.megami.push(v);
		return true;
	};
	String(text || "").replace(/\r/g, "").split("\n").forEach(function(line) {
		line = line.trim();
		if(/^megami\b/i.test(line))
		{
			line.toUpperCase().split(",").slice(1).forEach(function(v) { v = v.trim(); if(v && (VARIANTS.indexOf(v) == -1 || !addMegami(v))) r.unknown.push(v); });
			return;
		}
		var ids = line.match(/\b\d\d-(?:O\d?|A{1,2}\d)-[NS]\d\b/gi);
		if(ids)
		{
			ids.forEach(function(id) { id = id.toUpperCase(); var c = cardById[SHARED[id] || id]; if(c) cards.push(c); else r.unknown.push(id); });
			return;
		}
		line = line.replace(/^(normal|special)\b,?/i, "").replace(/^[·・･*\-]\s*/, "").trim();
		if(!line || /^[【#]|^(通常札|切札|メガミ)/.test(line)) return;
		var c = cardByName[nameKey(line)] || cardByName[nameKey(line.replace(/\s*[（(].*$/, ""))];
		if(c) cards.push(c); else r.unknown.push(line);
	});
	if(!r.megami.length) inferMegami(cards).forEach(addMegami);
	var pool = deckPool(r);
	cards.forEach(function(c) {
		if(pool.indexOf(c) == -1 || limitReason(c, r)) r.dropped.push(c[NAME]);
		else r[zoneOf(c)].push(c);
	});
	sortDeck(r);
	return r;
}

// 找出包含最多張卡的兩柱組合 (同分時取形態順序在前的，也就是原版優先)
function inferMegami(cards)
{
	var best = [], score = 0;
	var hit = VARIANTS.filter(function(v) { return cards.some(function(c) { return ownersOf[c[ID]].indexOf(v) != -1; }); });
	hit.forEach(function(a, i) {
		[null].concat(hit.slice(i + 1)).forEach(function(b) {
			if(b && vNo(a) == vNo(b)) return;
			var n = cards.filter(function(c) { return ownersOf[c[ID]].indexOf(a) != -1 || (b && ownersOf[c[ID]].indexOf(b) != -1); }).length;
			if(n > score) { score = n; best = b ? [a, b] : [a]; }
		});
	});
	return best;
}

function loadMessage(r)
{
	var few = function(a) { return a.slice(0, 5).join("、") + (a.length > 5 ? " …等 " + a.length + " 筆" : ""); };
	return [r.unknown.length ? "找不到：" + few(r.unknown) : "", r.dropped.length ? "不在所選メガミ、重複或超過張數而略過：" + few(r.dropped) : ""].filter(function(s) { return s; }).join("／");
}
