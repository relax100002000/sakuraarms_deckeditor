/*
	桜降る代に決闘を Deck Builder
	based on WIXOSS_deckeditor

	選 2 柱メガミ (双掌繚乱) → 從兩柱的卡選通常札 7＋切札 3 (眼前構築)
	滿了要先移出才能放入另一張
*/

const PAGE_SIZE = 14;

const DECK_LIST_KEY = "SAKURADeckNameList";
const DECK_KEY_PREFIX = "SAKURA_deck_";
const COMMENT_SUFFIX = "_SAKURAcomment";
const DARK_KEY = "sakura_dark_mode";
const LANG_KEY = "sakura_lang";
const FORMAT_KEY = "sakura_format";
const CURRENT_KEY = "sakura_current";	// 編輯中的牌組，重新整理後還原

var rdeckArr = [];
var page = 0;
var deck = {megami: [], normal: [], special: []};
var deckNamelist = [];
var typeobj = null, megamiobj = null, rangeobj = null;
var showZh = false;		// 效果文字顯示中文
var format = "full";	// common.js 的 FORMAT_LIST

function lsGet(k) { try { return localStorage.getItem(k); } catch(e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch(e) {} }

/* ========================================================= */
/*  Init                                                      */
/* ========================================================= */

window.addEventListener('DOMContentLoaded', function() {
	showZh = lsGet(LANG_KEY) == "zh";
	format = lsGet(FORMAT_KEY) || "full";
	$("#selectFormat").html(FORMAT_LIST.map(function(f) { return "<option value='" + f[0] + "'>" + f[1] + "</option>"; }).join(""));
	$("#selectLang").val(showZh ? "zh" : "ja");
	$("#selectFormat").val(format);
	buildFilterControls();
	buildDeckSlots();
	buildResultSlots();
	buildCharts();

	document.getElementById('fileinput').addEventListener('change', readSingleFile, false);
	document.getElementById('commentFileinput').addEventListener('change', readSingleCommentFile, false);

	$("#textsearch").keydown(function(event) { if(event.keyCode == 13) search(); });
	$(".filter-select, .range-input").change(function() { search(); });

	onloaddeck();
	applyCode(lsGet(CURRENT_KEY) || "", true);
	showTab("pool");
	updateDarkModeButton();
	applyDarkModeImages();
});

function hideInfo() { $('#cardinformation').css('visibility', 'hidden'); }

function setLang(v)
{
	showZh = v == "zh";
	lsSet(LANG_KEY, v);
	if(previewCard) showInfotable(previewCard);
	renderMegami();
	renderPool();
}

function setFormat(v)
{
	format = v;
	lsSet(FORMAT_KEY, v);
	var gone = applyFormat(deck, v);
	fillMegamiFilter();
	deckChanged();
	if(gone.length) toast("已移出不能使用的卡：" + gone.join("、"));
}

function clickSpan(x)
{
	var cb = $(x).prev("input");
	cb.prop("checked", !cb.prop("checked")).change();
}

/* ========================================================= */
/*  メガミ選擇                                                 */
/* ========================================================= */

function renderMegami()
{
	$("#megamiPick").html(megamiData.filter(function(m) { return format == "classic" || !m.classic; }).map(function(m) {
		var cur = deck.megami.filter(function(v) { return vNo(v) == m.no; })[0];
		return "<div class='mg" + (cur ? " on" : "") + "' style='border-left-color:" + m.hex + "'><b onclick=\"toggleMegami('" + (cur || m.no + (m.forms.O ? "-O" : "-O1")) + "')\">" + (showZh ? m.zh : m.name) + "</b>" +
			FORM_LIST.filter(function(f) { return m.forms[f] && allowed(m.no + "-" + f, format); }).map(function(f) {
				var v = m.no + "-" + f;
				return "<button type='button' class='fm" + (cur == v ? " on" : "") + "' title='" + escapeHtml(variantName(v, showZh)) + "' onclick=\"toggleMegami('" + v + "')\">" + escapeHtml(m.forms[f][showZh ? 2 : 1]) + "</button>";
			}).join("") + "</div>";
	}).join(""));
}

function toggleMegami(v)
{
	var r = toggleVariant(deck, v);
	if(r.error) { toast(r.error); return; }
	deckChanged();
	if(r.gone.length) toast("已移出不能使用的卡：" + r.gone.join("、"));
}

/* ========================================================= */
/*  眼前構築 (所選兩柱的全部卡片)                                */
/* ========================================================= */

function cardTag(c, w, h, cls)
{
	return "<img class='deck-slot " + (cls || "") + "' width='" + w + "px' height='" + h + "px' src='" + cardImgSrc(c) + "' alt='" + c[ID] + "' onmouseover=\"onmouseShow(this, 'search');\" onclick='addDeck(this)' oncontextmenu='addDeck(this); return false;'>";
}

function renderPool()
{
	if(!deck.megami.length) { $("#poolBox").html("<div class='sub-note' style='margin:20px 0;'>先從上面選 2 柱メガミ，這裡會列出可以選的卡（通常 22 張）。點メガミ名＝原版，點右邊的象徵武器＝指定形態。ホノカ、ヤツハ 等新幕メガミ請把上面的賽制切到「古典戦」。</div>"); return; }
	var done = [];
	$("#poolBox").html(deck.megami.map(function(v) {
		var m = megamiByNo[vNo(v)], pool = poolOf(v), ex = extrasOf(v);
		var tag = function(c) {
			var dup = done.indexOf(c) != -1;
			done.push(c);
			return dup ? "" : cardTag(c, 112, 156, inDeck(c, deck) ? "used" : "");
		};
		return "<div class='pool-head' style='border-left-color:" + m.hex + "'><b>" + escapeHtml(variantName(v, showZh)) + "</b> <small>" + formatText(showZh ? m.descZh : m.desc) + "</small></div>" +
			"<div>" + pool.slice(0, 7).map(tag).join("") + "</div>" +
			"<div style='display:flex;align-items:flex-end;'><div style='white-space:nowrap;'>" + pool.slice(7).map(tag).join("") + "</div>" +
			(ex.length ? "<div class='extra-box'><small>追加札（不佔牌組）</small><br>" + ex.map(function(c) { return cardTag(c, 56, 78, "extra"); }).join("") + "</div>" : "") + "</div>";
	}).join(""));
	applyDarkModeImages();
}

function showTab(t)
{
	$("#poolTab").toggle(t == "pool");
	$("#searchTab").toggle(t == "search");
	$("#tab_pool").toggleClass("on", t == "pool");
	$("#tab_search").toggleClass("on", t == "search");
	if(t == "search") search(true);
}

/* ========================================================= */
/*  全部卡片搜尋                                               */
/* ========================================================= */

function fillSelect(sel, all, list, labelFn)
{
	$(sel).html("<option value=''>" + all + "</option>" + list.map(function(x) { return "<option value='" + escapeHtml(x) + "'>" + escapeHtml(labelFn ? labelFn(x) : x) + "</option>"; }).join(""));
}

function fillMegamiFilter()
{
	var cur = $("#selectMegami").val();
	fillSelect("#selectMegami", "--全部メガミ--", megamiData.filter(function(m) { return format == "classic" || !m.classic; }).map(function(m) { return m.no; }), function(no) { return megamiByNo[no].name + " " + megamiByNo[no].zh; });
	if($("#selectMegami option[value='" + cur + "']").length) $("#selectMegami").val(cur);
}

function buildFilterControls()
{
	var nums = [];
	for(var i = 0; i <= 10; i++) nums.push(String(i));
	fillMegamiFilter();
	fillSelect("#selectForm", "--原版＋アナザー--", FORM_LIST, function(f) { return f == "O" ? "原版 (O)" : /^O/.test(f) ? "イニル " + f : "アナザー " + f; });
	fillSelect("#selectKeyword", "--全部效果關鍵字--", KEYWORD_LIST.map(function(k) { return k[0]; }));
	fillSelect("#selectRange", "--適正距離含--", nums);
	var check = function(id, cls, hex, label) { return "<input type='checkbox' id='" + id + "' class='" + cls + "' checked onchange='search()'><span onclick='clickSpan(this)'>" + (hex ? "<i class='color-chip' style='background:" + hex + "'></i>" : "") + label + " </span>&ensp;"; };
	$("#checkRow").html(
		check("z_0", "z-check", "", "通常札") + check("z_1", "z-check", "", "切札") + "｜&ensp;" +
		TYPE_LIST.map(function(t, i) { return check("t_" + i, "t-check", TYPE_HEX[t], t); }).join("") + "｜&ensp;" +
		check("s_none", "s-check", "", "無副類別") + SUB_LIST.map(function(t, i) { return check("s_" + i, "s-check", SUB_HEX[t], t); }).join(""));
}

function buildResultSlots()
{
	var s = "";
	for(var i = 0; i < PAGE_SIZE; i++) s += "<img id='rdeck_" + i + "' class='deck-slot' onmouseover=\"onmouseShow(this, 'search');\" onclick='addDeck(this)' oncontextmenu='addDeck(this); return false;' alt='' height='156px' width='112px' src='img/empty.jpg'>" + (i == PAGE_SIZE / 2 - 1 ? "<br>" : "");
	$("#resultRows").html(s);
}

var hayCache = {};
function haystack(c)
{
	return hayCache[c[ID]] = hayCache[c[ID]] || nameKey([c[ID], officialNo(c), c[NAME], c[NAMEZH], c[TYPE], c[SUB], c[TEXT], c[TEXTZH]].concat(ownersOf[c[ID]].map(function(v) { return variantName(v) + " " + variantName(v, true); })).join(" "));
}

function numIn(v, id)
{
	var lo = $("#min_" + id).val(), hi = $("#max_" + id).val();
	if(lo === "" && hi === "") return true;
	return typeof v == "number" && (lo === "" || v >= +lo) && (hi === "" || v <= +hi);
}

function search(keepPage)
{
	// "..." 內的空白視為同一個關鍵字
	var keywords = (nameKey($("#textsearch").val()).match(/"[^"]+"|[^\s"]+/g) || []).map(function(s) { return s.replace(/"/g, ""); });
	var on = function(id) { return $("#" + id).prop("checked"); };
	var mg = $("#selectMegami").val(), form = $("#selectForm").val(), kw = $("#selectKeyword").val(), rg = $("#selectRange").val();

	rdeckArr = cardData.filter(function(c) {
		if(!on(isSpecial(c) ? "z_1" : "z_0") || !on("t_" + TYPE_LIST.indexOf(c[TYPE])) || !on(c[SUB] ? "s_" + SUB_LIST.indexOf(c[SUB]) : "s_none")) return false;
		if(mg && !ownersOf[c[ID]].some(function(v) { return vNo(v) == mg; })) return false;
		if(form && formOf(c) != form) return false;
		if(!ownersOf[c[ID]].some(function(v) { return allowed(v, format); })) return false;
		if(kw && keywordsOf(c).indexOf(kw) == -1) return false;
		if(rg && cardRange(c).indexOf(+rg) == -1) return false;
		if(!numIn(c[COST], "cost") || !numIn(c[CAPACITY], "cap")) return false;
		var hay = haystack(c);
		return keywords.every(function(k) { return hay.indexOf(k) != -1; });
	});

	// 數值不固定 (X) 或沒有該數值的卡排最後
	var by = function(col) { return function(a, b) { var x = typeof a[col] == "number", y = typeof b[col] == "number"; return y - x || (x ? a[col] - b[col] : 0); }; };
	var sorters = { "1": function(a, b) { return TYPE_LIST.indexOf(a[TYPE]) - TYPE_LIST.indexOf(b[TYPE]); }, "2": by(COST), "3": by(CAPACITY),
		"4": function(a, b) { return (cardRange(a).length ? Math.min.apply(null, cardRange(a)) : 99) - (cardRange(b).length ? Math.min.apply(null, cardRange(b)) : 99); } };
	var sorter = sorters[$("#selectSort").val()];
	if(sorter) rdeckArr.sort(sorter);

	if(keepPage !== true) page = 0;
	page = Math.min(page, Math.max(0, Math.ceil(rdeckArr.length / PAGE_SIZE) - 1));
	showrdeck();
}

function clearFilter()
{
	$("#checkRow input").prop("checked", true);
	$("#textsearch, .range-input").val("");
	$("#searchTab .filter-select").val("");
	search();
}

function showrdeck()
{
	for(var i = 0; i < PAGE_SIZE; i++)
	{
		var c = rdeckArr[page * PAGE_SIZE + i];
		$("#rdeck_" + i).attr("src", c ? cardImgSrc(c) : "img/empty.jpg").attr("alt", c ? c[ID] : "").toggleClass("used", !!c && inDeck(c, deck));
	}
	applyDarkModeImages();
	$("#totalCard").html(rdeckArr.length);
	$("#pageInput").val(rdeckArr.length ? page + 1 : 0);
	$("#pageMax").text(Math.ceil(rdeckArr.length / PAGE_SIZE));
}

function changePage(x)
{
	var maxPage = Math.max(0, Math.ceil(rdeckArr.length / PAGE_SIZE) - 1);
	if(x == "back") page = (page > 0) ? page - 1 : maxPage;
	else page = (page < maxPage) ? page + 1 : 0;
	showrdeck();
}

function gotoPage(v)
{
	var maxPage = Math.max(0, Math.ceil(rdeckArr.length / PAGE_SIZE) - 1);
	page = Math.max(0, Math.min(maxPage, (parseInt(v, 10) || 1) - 1));
	showrdeck();
}

/* ========================================================= */
/*  Add / Delete                                              */
/* ========================================================= */

var toastTimer = null;
function toast(msg)
{
	var el = document.getElementById("sakuraToast");
	if(!el)
	{
		el = document.createElement("div");
		el.id = "sakuraToast";
		el.style.cssText = "position:fixed;left:50%;top:18px;transform:translateX(-50%);background:rgba(40,40,40,0.92);color:#fff;padding:8px 16px;border-radius:8px;z-index:10001;font-size:14px;pointer-events:none;transition:opacity .2s;max-width:80vw;";
		document.body.appendChild(el);
	}
	el.textContent = msg;
	el.style.opacity = "1";
	clearTimeout(toastTimer);
	toastTimer = setTimeout(function(){ el.style.opacity = "0"; }, 2600);
}

function addDeck(x)
{
	var c = cardById[x.alt];
	if(!c) return;
	// 點已在牌組的卡＝移出
	if(inDeck(c, deck)) { removeCard(c); return; }
	var r = addToDeck(deck, c, format);
	if(r.msg) toast(r.msg);
	if(r.ok) deckChanged();
}

function removeCard(c)
{
	var z = zoneOf(c);
	deck[z] = deck[z].filter(function(x) { return x !== c; });
	deckChanged();
}

function delDeck(zone, idx)
{
	if(idx >= deck[zone].length) return;
	removeCard(deck[zone][idx]);
	var img = document.getElementById(zone + "_" + idx);
	if(img) onmouseShow(img, 'deck');
}

function deckChanged()
{
	sortDeck(deck);
	lsSet(CURRENT_KEY, buildCode());
	renderMegami();
	showAlldeck();
	renderPool();
	search(true);
}

function cleardeck()
{
	if(!confirm("It will clear current deck. Are you sure?")) return;
	dataInit();
}

function dataInit()
{
	deck = {megami: [], normal: [], special: []};
	deckChanged();
}

/* ========================================================= */
/*  Render deck                                               */
/* ========================================================= */

function buildDeckSlots()
{
	["normal", "special"].forEach(function(z) {
		var s = "";
		for(var i = 0; i < ZONE_MAX[z]; i++) s += "<img id='" + z + "_" + i + "' class='deck-slot' width='126px' height='176px' src='img/empty.jpg' alt='' onmouseover=\"onmouseShow(this, 'deck');\" onclick=\"delDeck('" + z + "', " + i + ");\" oncontextmenu='return false;'>";
		$("#" + z + "Zone").html(s);
	});
}

function countBy(arr, fn)
{
	var n = {};
	arr.forEach(function(c) { var k = fn(c); if(k) n[k] = (n[k] || 0) + 1; });
	return n;
}

function showAlldeck()
{
	["normal", "special"].forEach(function(z) {
		for(var i = 0; i < ZONE_MAX[z]; i++)
		{
			var c = deck[z][i];
			$("#" + z + "_" + i).attr("src", c ? cardImgSrc(c) : "img/empty.jpg").attr("alt", c ? c[ID] : "");
		}
		$("#" + z + "Count").text(deck[z].length + " / " + ZONE_MAX[z]).toggleClass("ok", deck[z].length == ZONE_MAX[z]);
	});

	var all = allCards(deck), sub = countBy(all, function(c) { return c[SUB]; });
	var costs = deck.special.map(function(c) { return c[COST]; });
	$("#deckMegami").html(deck.megami.map(function(v) { return chip(megamiByNo[vNo(v)].hex, variantName(v, showZh)); }).join("&emsp;") || "<span class='sub-note'>尚未選擇メガミ</span>");
	$("#deckStat").html(all.length ? "対応 " + (sub["対応"] || 0) + "　全力 " + (sub["全力"] || 0) + (costs.length ? "　切札消費 " + costs.join("・") : "") : "");
	$("#deckWarn").html(deckWarnings(deck).map(function(s) { return "⚠ " + escapeHtml(s); }).join("<br>"));

	applyDarkModeImages();
	updatechart();
}

/* ========================================================= */
/*  Charts                                                    */
/* ========================================================= */

function getLegendColor()
{
	return document.body.classList.contains('dark-mode') ? '#e6e6e6' : 'rgb(0, 0, 0)';
}

function makeDoughnut(id, labels, colors)
{
	if(typeof Chart === 'undefined') return null;	// 離線時圖表省略
	return new Chart(document.getElementById(id), {
		type: 'doughnut',
		data: {
			labels: labels,
			datasets: [{ data: labels.map(function(){ return 0; }), backgroundColor: colors, hoverOffset: 4 }]
		},
		options: {
			plugins: {
				legend: { display: true, labels: { color: getLegendColor(), font: { size: 11 }, boxWidth: 12 } }
			}
		}
	});
}

const RANGE_LABELS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];

function buildCharts()
{
	typeobj = makeDoughnut('typeChart', TYPE_LIST, TYPE_LIST.map(function(t) { return TYPE_HEX[t]; }));
	megamiobj = makeDoughnut('megamiChart', [], []);
	if(typeof Chart === 'undefined') return;
	var axis = function(title) { return { stacked: true, title: { display: true, text: title, color: getLegendColor() }, ticks: { color: getLegendColor(), precision: 0, stepSize: 1 }, grid: { display: false } }; };
	rangeobj = new Chart(document.getElementById('rangeChart'), {
		type: 'bar',
		data: { labels: RANGE_LABELS, datasets: [{ label: "通常札", data: [], backgroundColor: "#c0392b" }, { label: "切札", data: [], backgroundColor: "#e0a030" }] },
		options: { responsive: false, plugins: { legend: { labels: { color: getLegendColor(), font: { size: 11 }, boxWidth: 12 } } }, scales: { x: axis("間合（能打到的攻撃張數）"), y: axis("") } }
	});
}

function updatechart()
{
	if(!typeobj) return;
	var all = allCards(deck), t = countBy(all, function(c) { return c[TYPE]; });
	typeobj.data.datasets[0].data = TYPE_LIST.map(function(x) { return t[x] || 0; });
	typeobj.update();
	var m = deck.megami.map(function(v) { return [megamiByNo[vNo(v)], all.filter(function(c) { return poolOf(v).indexOf(c) != -1; }).length]; });
	megamiobj.data.labels = m.map(function(x) { return x[0].name; });
	megamiobj.data.datasets[0].data = m.map(function(x) { return x[1]; });
	megamiobj.data.datasets[0].backgroundColor = m.map(function(x) { return x[0].hex; });
	megamiobj.update();
	["normal", "special"].forEach(function(z, i) {
		rangeobj.data.datasets[i].data = RANGE_LABELS.map(function(r) { return deck[z].filter(function(c) { return cardRange(c).indexOf(+r) != -1; }).length; });
	});
	rangeobj.update();
}

function updateChartsTheme()
{
	var color = getLegendColor();
	[typeobj, megamiobj, rangeobj].forEach(function(obj) {
		if(!obj) return;
		obj.options.plugins.legend.labels.color = color;
		var s = obj === rangeobj ? obj.options.scales : {};
		for(var k in s) { s[k].ticks.color = color; s[k].title.color = color; }
		obj.update();
	});
}

/* ========================================================= */
/*  Card preview                                              */
/* ========================================================= */

var bigPicLocked = false;
(function setupBigPicAltLock(){
	function setLocked(v) {
		if(v === bigPicLocked) return;
		bigPicLocked = v;
		window.bigPicLocked = v;
		document.body.classList.toggle('bigpic-locked', v);
	}
	function sync(e) { setLocked(!!e.altKey); }
	window.addEventListener('keydown', function(e) {
		if((e.key === 'Alt' || e.keyCode === 18) && !e.ctrlKey && !e.shiftKey && !e.metaKey) e.preventDefault();
		sync(e);
	}, true);
	window.addEventListener('keyup', sync, true);
	window.addEventListener('mousemove', sync, true);
	window.addEventListener('mouseover', sync, true);
	window.addEventListener('mousedown', sync, true);
	window.addEventListener('blur', function() { setLocked(false); });
})();

var previewCard = null;

function onmouseShow(x, source)
{
	if(bigPicLocked || !x.alt) return;	// 空白欄位：不影響目前預覽
	$('#cardinformation').css('margin', source == 'search' ? '120px 0px 0px 40px' : '120px 0px 0px 960px');
	previewCard = cardById[x.alt];
	$("#cardinformation").css("visibility", "visible");
	$("#big_pic").attr("src", cardImgSrc(previewCard)).attr("alt", previewCard[ID]);
	showInfotable(previewCard);
}

function infoRow(label, value)
{
	return "<tr><td class='label'>" + label + "</td><td>" + value + "</td></tr>";
}

function chip(color, text)
{
	return "<i class='color-chip' style='background:" + color + "'></i>" + escapeHtml(text);
}

function showInfotable(c)
{
	var two = c[RANGE2] !== "" || c[DAMAGE2] !== "";
	var pair = function(a, b) { return escapeHtml(a || "—") + (two ? "　<span class='sub-note'>傘開</span> " + escapeHtml(b || "—") : ""); };
	var str = infoRow("卡號", escapeHtml(officialNo(c)));
	str += infoRow("卡名", "<b>" + escapeHtml(c[NAME]) + "</b>" + (c[NAMEZH] && c[NAMEZH] != c[NAME] ? "<br>" + escapeHtml(c[NAMEZH]) : ""));
	var own = ownersOf[c[ID]].map(function(v) { return variantName(v, showZh); });
	str += infoRow("メガミ", isExtra(c) ? chip(megamiOf(c).hex, showZh ? megamiOf(c).zh : megamiOf(c).name) : "<i class='color-chip' style='background:" + megamiOf(c).hex + "'></i>" + own.map(escapeHtml).join("<br>"));
	str += infoRow("種類", (isExtra(c) ? "追加札" : (isSpecial(c) ? "切札" : "通常札")) + (c[TYPE] ? "　" + chip(TYPE_HEX[c[TYPE]], c[TYPE]) : "") + (c[SUB] ? " / " + chip(SUB_HEX[c[SUB]], c[SUB]) : ""));
	if(c[RANGE]) str += infoRow("適正距離", pair(c[RANGE], c[RANGE2]));
	if(c[DAMAGE]) str += infoRow("傷害", pair(c[DAMAGE], c[DAMAGE2]) + " <span class='sub-note'>（オーラ/ライフ）</span>");
	if(c[CAPACITY] !== "") str += infoRow("納", c[CAPACITY] + (c[GROW] !== "" ? "　生育 " + c[GROW] : ""));
	if(c[COST] !== "") str += infoRow("消費", escapeHtml(c[COST]));
	if(c[FROM]) str += infoRow("取得方式", escapeHtml(cardById[c[FROM]][NAME]));

	str += "<tr><td colspan='2' style='line-height:1.7;'>" + (formatText(showZh ? c[TEXTZH] : c[TEXT]) || "<span class='sub-note'>（無效果）</span>") + "</td></tr>";

	str += "<tr><td colspan='2'><textarea id='comment' placeholder='Comment' style='width: 270px; height: 40px; resize: vertical; vertical-align: middle;'>" + escapeHtml(lsGet(c[ID] + COMMENT_SUFFIX) || "") + "</textarea>" +
		"<button style='vertical-align: middle; margin-left: 6px;' onclick=\"setComment('" + c[ID] + "')\">更新</button>" +
		"<span id='commentMsg' style='font-size: 12px; color: #2e7d32; margin: 0 0 0 6px;'></span></td></tr>";
	$("#infoTable").html(str);
}

function setComment(id)
{
	try {
		var v = $("#comment").val();
		if(v != "") localStorage.setItem(id + COMMENT_SUFFIX, v);
		else localStorage.removeItem(id + COMMENT_SUFFIX);
		$("#commentMsg").text(v != "" ? "已儲存" : "已刪除");
	} catch(e) {
		$("#commentMsg").text("Failed");
	}
}

/* ========================================================= */
/*  Popup windows                                             */
/* ========================================================= */

function showPopup(containerId)
{
	var el = document.getElementById(containerId);
	el.style.display = "block";
	window.onmousedown = function(e) {
		if(e.target == el) el.style.display = "none";
	};
}

function openWindow(x)
{
	if(x == "view")
	{
		showDeckView();
		showPopup("window-container");
	}
	else
	{
		showList();
		showPopup("window-container-list");
	}
}

function showDeckView()
{
	var title = $("#selectDeck").val() || "";
	var row = function(t, arr, w, h) { return "<div class='view-row'><span class='view-title'>" + t + " (" + arr.length + ")</span>" + arr.map(function(c) { return "<img width='" + w + "px' height='" + h + "px' src='" + cardImgSrc(c) + "' alt='' title='" + escapeHtml(c[NAME]) + "'>"; }).join("") + "</div>"; };
	var ex = deckExtras(deck);
	$("#deckView").html((title ? "<div style='font-size:20px;font-weight:bold;margin-bottom:8px;'>" + escapeHtml(title) + "</div>" : "") +
		"<div style='margin-bottom:10px;'>" + $("#deckMegami").html() + "</div>" +
		row("通常札", deck.normal, 186, 260) + row("切札", deck.special, 186, 260) + (ex.length ? row("追加札", ex, 100, 140) : ""));
}

function showList()
{
	var table = function(t, arr) { return "<br><b>" + t + " (" + arr.length + ")</b><br><br><table>" + arr.map(function(c) {
		return "<tr><td style='width:200px;'>" + escapeHtml(c[NAME]) + "</td><td style='width:160px;'>" + escapeHtml(c[NAMEZH]) + "</td><td style='width:110px;'>" + escapeHtml(c[TYPE] + (c[SUB] ? "/" + c[SUB] : "")) + "</td><td style='width:80px;'>" + escapeHtml(c[RANGE]) + "</td><td style='width:60px;'>" + escapeHtml(c[DAMAGE]) + "</td><td>" + (c[COST] !== "" ? "消費 " + escapeHtml(c[COST]) : "") + "</td></tr>"; }).join("") + "</table>"; };
	$("#decklist").html("<button class='small-btn' onclick='copyTextList(this);'>複製文字牌表</button><div style='margin-top:10px;'>" + $("#deckMegami").html() + "</div>" + table("通常札", deck.normal) + table("切札", deck.special));
}

// 文字牌表 (Load code 讀得回來)
function buildTextList()
{
	var names = function(a) { return a.map(function(c) { return "・" + c[NAME]; }).join("\n"); };
	return "【" + deck.megami.map(function(v) { return variantName(v); }).join("／") + "】\n通常札\n" + names(deck.normal) + "\n切札\n" + names(deck.special);
}

function copyTextList(btn)
{
	var ta = document.createElement("textarea");
	ta.value = buildTextList();
	btn.parentNode.appendChild(ta);
	ta.select();
	document.execCommand("copy");
	ta.parentNode.removeChild(ta);
	btn.textContent = "已複製";
}

/* ========================================================= */
/*  Deck code / save / load                                   */
/* ========================================================= */

function buildCode() { return buildDeckCode(deck); }

function applyCode(text, quiet)
{
	var r = parseCode(text);
	deck = {megami: r.megami, normal: r.normal, special: r.special};
	// 目前賽制不能用這副牌組時自動切換
	var f = formatFor(deck.megami, format);
	if(f != format) { format = f; lsSet(FORMAT_KEY, f); $("#selectFormat").val(f); fillMegamiFilter(); }
	deckChanged();
	var msg = loadMessage(r);
	if(msg && !quiet) toast(msg);
	return r;
}

function openCodeWindow()
{
	$("#textCode").val(buildCode());
	$("#deckTitle").val($("#selectDeck").val() || $("#deckTitle").val() || "Simple Deck");
	$("#deckStr").html("&emsp;");
	showPopup("window-container-code");
}

function loadFromCode()
{
	var r = applyCode($("#textCode").val());
	$("#deckStr").text("Deck code loaded. " + loadMessage(r));
}

function downloadDeck()
{
	var content = buildCode();
	$("#textCode").val(content);
	var blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
	var a = document.createElement('a');
	a.href = URL.createObjectURL(blob);
	a.setAttribute('download', ($("#deckTitle").val() || "deck") + ".csv");
	a.click();
}

function readSingleFile(evt)
{
	var f = evt.target.files[0];
	if(!f) { alert("Failed to load file"); return; }
	$("#deckTitle").val(f.name.replace(/\.(csv|txt|json)$/i, ""));
	var r = new FileReader();
	r.onload = function(e) {
		$("#textCode").val(e.target.result);
		applyCode(e.target.result);
		$("#deckStr").html("Deck file loaded.");
	};
	r.readAsText(f);
	$("#fileinput").val("");
}

function copyClipboard()
{
	var t = document.querySelector('#textCode');
	t.select();
	try {
		if(navigator.clipboard) navigator.clipboard.writeText(t.value);
		else document.execCommand('copy');
	} catch(e) { document.execCommand('copy'); }
	$("#deckStr").html("Deck code copied!");
}

function saveDeckNameList()
{
	try { localStorage.setItem(DECK_LIST_KEY, JSON.stringify(deckNamelist)); } catch(e) {}
}

function onloaddeck()
{
	try {
		deckNamelist = JSON.parse(localStorage.getItem(DECK_LIST_KEY)) || [];
	} catch(e) {
		deckNamelist = [];
	}
	updateDecklist("");
}

function updateDecklist(select)
{
	var str = "<option value=''>--Select Deck--</option>";
	for(var i = 0; i < deckNamelist.length; i++)
	{
		var n = escapeHtml(deckNamelist[i]);
		str += "<option value='" + n + "'" + (select == deckNamelist[i] ? " selected" : "") + ">" + n + "</option>";
	}
	$("#selectDeck").html(str);
}

function selectDeck()
{
	var name = $("#selectDeck").val();
	if(!name) { dataInit(); return; }
	var code = "";
	try { code = localStorage.getItem(DECK_KEY_PREFIX + name) || ""; } catch(e) {}
	applyCode(code);
}

function addDecklist()
{
	var title = $.trim($("#deckTitle").val());
	if(title == "") { alert("Do not set empty string as title."); return; }

	var exists = deckNamelist.indexOf(title) != -1;
	if(exists && !confirm("Deck exist. Do you want to overwrite it?")) return;

	applyCode($("#textCode").val());
	try { localStorage.setItem(DECK_KEY_PREFIX + title, buildCode()); } catch(e) { alert("Failed to save deck."); return; }
	if(!exists) deckNamelist.push(title);
	saveDeckNameList();
	updateDecklist(title);
	$("#deckStr").html("Deck has been added.");
}

function deletedecklist()
{
	var name = $("#selectDeck").val();
	if(!name) return;
	if(!confirm("It will delete this deck. Are you sure?")) return;
	try { localStorage.removeItem(DECK_KEY_PREFIX + name); } catch(e) {}
	var idx = deckNamelist.indexOf(name);
	if(idx != -1) deckNamelist.splice(idx, 1);
	saveDeckNameList();
	updateDecklist("");
	dataInit();
}

function resetAllDecks()
{
	if(!confirm("Delete ALL saved decks? This cannot be undone.")) return;
	for(var i = 0; i < deckNamelist.length; i++)
	{
		try { localStorage.removeItem(DECK_KEY_PREFIX + deckNamelist[i]); } catch(e) {}
	}
	deckNamelist = [];
	saveDeckNameList();
	updateDecklist("");
	$("#deckStr").html("All saved decks were deleted.");
}

/* ========================================================= */
/*  Comment manager                                           */
/* ========================================================= */

function collectCurrentComments()
{
	var obj = {};
	try {
		for(var i = 0; i < localStorage.length; i++)
		{
			var k = localStorage.key(i);
			if(k && k.length > COMMENT_SUFFIX.length && k.slice(-COMMENT_SUFFIX.length) == COMMENT_SUFFIX)
			{
				obj[k.slice(0, -COMMENT_SUFFIX.length)] = localStorage.getItem(k);
			}
		}
	} catch(e) {}
	return obj;
}

function openCommentManager()
{
	$("#textCommentCode").val(JSON.stringify(collectCurrentComments(), null, 2));
	$("#commentStr").html("&emsp;");
	showPopup("window-container-comment");
}

function applyCommentText()
{
	var obj;
	try { obj = JSON.parse($("#textCommentCode").val()); } catch(e) { $("#commentStr").html("Invalid JSON."); return; }
	var n = 0;
	for(var k in obj)
	{
		if(!cardById[k]) continue;
		try {
			if(obj[k]) localStorage.setItem(k + COMMENT_SUFFIX, String(obj[k]));
			else localStorage.removeItem(k + COMMENT_SUFFIX);
			n++;
		} catch(e) {}
	}
	$("#commentStr").html(n + " comment(s) applied.");
}

function downloadCommentBlob()
{
	var content = JSON.stringify(collectCurrentComments(), null, 2);
	var blob = new Blob([content], { type: "text/plain;charset=utf-8;" });
	var a = document.createElement('a');
	a.href = URL.createObjectURL(blob);
	a.setAttribute('download', "sakuraarms_comment.json");
	a.click();
}

function copyCommentClipboard()
{
	var t = document.querySelector('#textCommentCode');
	t.select();
	try {
		if(navigator.clipboard) navigator.clipboard.writeText(t.value);
		else document.execCommand('copy');
	} catch(e) { document.execCommand('copy'); }
	$("#commentStr").html("Comment copied!");
}

function readSingleCommentFile(evt)
{
	var f = evt.target.files[0];
	if(!f) return;
	var r = new FileReader();
	r.onload = function(e) {
		$("#textCommentCode").val(e.target.result);
		applyCommentText();
	};
	r.readAsText(f);
	$("#commentFileinput").val("");
}

function resetAllComments()
{
	if(!confirm("Delete ALL comments? This cannot be undone.")) return;
	var obj = collectCurrentComments();
	for(var k in obj)
	{
		try { localStorage.removeItem(k + COMMENT_SUFFIX); } catch(e) {}
	}
	$("#textCommentCode").val("{}");
	$("#commentStr").html("All comments were deleted.");
}

/* ========================================================= */
/*  Dark mode                                                 */
/* ========================================================= */

function updateDarkModeButton()
{
	var btn = document.getElementById('darkModeToggle');
	if(btn) btn.textContent = document.body.classList.contains('dark-mode') ? '☀ Light' : '🌙 Dark';
}

function swapImageForDarkMode(img, isDark)
{
	var src = img.getAttribute('src');
	if(!src || src.indexOf("img/") != 0) return;
	var pairs = [["empty.jpg", "empty_black.jpg"], ["cancel_icon.png", "cancel_icon_black.png"], ["larrow.png", "larrow_black.png"], ["rarrow.png", "rarrow_black.png"]];
	for(var i = 0; i < pairs.length; i++)
	{
		if(isDark && src == "img/" + pairs[i][0]) { img.setAttribute('src', "img/" + pairs[i][1]); return; }
		if(!isDark && src == "img/" + pairs[i][1]) { img.setAttribute('src', "img/" + pairs[i][0]); return; }
	}
}

function applyDarkModeImages()
{
	var isDark = document.body.classList.contains('dark-mode');
	var imgs = document.getElementsByTagName('img');
	for(var i = 0; i < imgs.length; i++) swapImageForDarkMode(imgs[i], isDark);
}

function toggleDarkMode()
{
	document.body.classList.toggle('dark-mode');
	var isDark = document.body.classList.contains('dark-mode');
	try { localStorage.setItem(DARK_KEY, isDark ? '1' : '0'); } catch(e) {}
	updateDarkModeButton();
	updateChartsTheme();
	applyDarkModeImages();
}

/* ========================================================= */
/*  About                                                     */
/* ========================================================= */

function showVersion()
{
	alert("桜降る代に決闘を Deck Builder（非官方）\n(based on WIXOSS_deckeditor by ZZZ)\n\n" +
		"20261223 v1.00\n1.First release.\n2.收錄再演 " + SEASON + " 15 柱，與古典戦用的新幕 " + SEASON_NA + " 11 柱，共 " + cardData.length + " 張卡與追加札\n3.search/index.html：卡片搜尋＋組牌 (可安裝成 App)，Deck List 與註解共用\n\n" +
		"出典:『桜降る代に決闘を』 https://furuyoni.sekiseiro.com/\n(C) BakaFire Party / Art by TOKIAME\n卡片資料: FuruyoniRandom (bennyhe)");
}
