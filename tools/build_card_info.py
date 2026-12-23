"""
由 FuruyoniRandom 的卡片資料產生 js/card_info.js
  來源: https://github.com/bennyhe/FuruyoniRandom  src/config/sakura/carddata/
        re/sakura-s1-2.js (再演)、sakura-s10-2.js (新幕，只取再演沒有的メガミ，古典戦用)
  用法: pip install opencc-python-reimplemented
        python tools/build_card_info.py sakura-s1-2.js sakura-s10-2.js
來源檔只當資料解析 (jslit.py)，不會執行。新賽季換檔案後改下面的 SEASON。
"""
import datetime, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from jslit import load
import opencc

SEASON = 'シーズン1-2'
SEASON_NA = 'シーズン10-2'
CC = opencc.OpenCC('s2tw')
TYPE = {'attack': '攻撃', 'action': '行動', 'enhance': '付与', 'variable': '不定', 'transform': 'TransForm', 'extra': '', 'fate': '運命'}
SUB = {'reaction': '対応', 'fullpower': '全力'}

# 官方總合規則附則的アナザー稱號 (順序 = A1, A2)
TITLE = {'01': ['第一章', '調停者'], '02': ['第二章', '徒神'], '03': ['原初'], '04': ['旅芸人', '徒神'], '05': ['第三章', '消失'],
	'06': ['社交界'], '07': ['教主'], '08': ['鍛冶師'], '09': ['第四章'], '10': ['探索者', '徒神'], '11': ['帰還'], '12': ['祈祷師'],
	'13': ['終章'], '15': ['徒神'], '19': ['仮想樹'],
	'14': ['桜花拝'], '16': ['完全態', '自我'], '17': ['徒神'], '22': ['歴史家'], '26': ['イヌル', 'マヒル', 'アクル']}
HEX = {'01': '#d9536f', '02': '#4a78c0', '03': '#e0662f', '04': '#d98cb3', '05': '#4f8f6a', '06': '#8a78c4', '07': '#b8963a', '08': '#c77a3d',
	'09': '#7a4a9c', '10': '#3fa39a', '11': '#5c7288', '12': '#c9a92a', '13': '#5a5560', '15': '#69b3d6', '19': '#7da63c',
	'14': '#e58fb0', '16': '#5b4b9a', '17': '#2f8fc4', '18': '#a8483c', '20': '#a89a78', '21': '#a01c34', '22': '#8f7fc9', '23': '#d08a2e', '24': '#4a90a8', '25': '#4fa86a', '26': '#c45a7a'}

# 對照官網卡表與卡面後修正的來源錯字：卡號 → {欄位: 值}
FIXES = {
	'02-O-N3': {'name': '石突'}, '02-A2-S3': {'name': '絶唱絶華'}, '08-A1-N1': {'name': '炉火'}, '13-A1-S1': {'name': '残響装置：枢式'},
}
TEXT_FIX = [('選んだらば', '選んだならば'), ('フェイス', 'フェイズ'), ('タスト', 'ダスト'), ('、、', '、'), ('<攻撃>', '《攻撃》'), ('カードの上に\n置かれた', 'カードの上に置かれた'),
	('遅緩毒', '弛緩毒'), ('ゲージお雷神', 'ゲージと雷神'), ('フェーズ', 'フェイズ')]

GEAR = {'红': '攻', '蓝': '行', '绿': '付', '紫': '対', '黄': '全', 'X': 'X', 'Y': 'Y'}

def ja(t):
	t = (t or '')
	for a, b in TEXT_FIX: t = t.replace(a, b)
	return tidy(t)

def zh(t):
	t = re.sub(r'机巧：([红蓝绿紫黄XY]+)～\n?', lambda m: '<' + ''.join(GEAR[c] for c in m[1]) + '> ', t or '')
	return tidy(CC.convert(t))

def tidy(t):
	t = t.replace('<br>', '\n').replace('&nbsp;', ' ')
	t = re.sub(r'<i class="i-bean i-bean--(\w+)"></i>', lambda m: '<' + {'red': '攻', 'blue': '行', 'green': '付', 'purple': '対', 'yellow': '全'}[m[1]] + '>', t)
	return re.sub(r'[ \t　]*\n[ \t　]*', '\n', t).strip()

def num(v):
	if v in (None, ''): return ''
	return int(v) if re.fullmatch(r'\d+', str(v)) else str(v)

# 新幕：卡號 "14-honoka-a1-n-1-ex1" → (番號, 形態, 欄位, 舊官網圖檔)
def na_id(cid):
	if cid == '22-kiriko-o-s-4': return '22', 'O', 'S4KI', 'na_22_o_s/na_22_o_s_4_ki'
	m = re.match(r'(\d\d)-(?:[a-z]+-)?(o\d?|a{1,2}\d)-(.+)$', cid)
	no, form, rest = m.groups()
	slot = re.sub(r'^([ns])-(\d)', r'\1\2', rest).replace('-', '').upper()
	d = 'n' if rest.startswith(('di', 't')) and no != '18' else rest[0]
	return no, form.upper(), slot, 'na_%s_o_%s/na_%s_%s_%s' % (no, d, no, form, rest.replace('-', '_'))

def main(path, path_na):
	S = load(open(path, encoding='utf8').read(), 'const Sakura = ')
	NA = load(open(path_na, encoding='utf8').read(), 'const Sakura = ')
	megami, cards, extras = [], [], []
	seen = set()

	def row(c, no, form, slot, img, src=''):
		cid = '-'.join([no, form, slot])
		f = FIXES.get(cid, {})
		types = c.get('types') or []
		return [cid, f.get('name', tidy(c['namejp']).replace(' / ', '／')), zh(c['name']).replace(' / ', '／').replace('/', '／'),
			next((TYPE[t] for t in types if t in TYPE), ''), next((SUB[t] for t in types if t in SUB), ''),
			c.get('range') or '', c.get('damage') or '', c.get('rangeOpened') or '', c.get('damageOpened') or '',
			num(c.get('capacity')), num(c.get('capacityGrowup')), num(c.get('cost')), ja(c.get('textjp')), zh(c.get('text')), img, src]

	for g in S:
		base = g['list'][0]
		no, romaji = re.match(r're-(\d\d)-(\w+)-o-n-1', base['normal'][0]['id']).groups()
		forms = {}
		for i, l in enumerate(g['list']):
			form = 'A%d' % i if i else 'O'
			forms[form] = [TITLE[no][i - 1] if i else '', l['namejp'], CC.convert(l['name'])]
			for key in (('normal', 'special') if not i else ('changenormal', 'changespecial')):
				z = 'N' if 'normal' in key else 'S'
				for j, c in enumerate(l[key]):
					n = int(c['changeIndex']) if i else j + 1
					# トコヨ『旅芸人』的 N4 與サイネ『第二章』的 N1 是同一張 (兩柱合計只有 1 張)，只收一筆
					if no == '04' and form == 'A1' and z == 'N' and n == 4:
						assert c['namejp'] == next(r for r in cards if r[0] == '02-A1-N1')[1], c['namejp']
						continue
					cards.append(row(c, no, form, '%s%d' % (z, n), '%s_%s_%s_%s_%d' % (no, romaji, form.lower(), z.lower(), n)))
			for key in ('extra', 'poison', 'transform', 'changeExtra', 'changeTransform', 'girlBoard'):
				for c in l.get(key) or []:
					if c['id'] in seen: continue	# 同名多張只收一筆
					seen.add(c['id'])
					m = re.match(r're-\d\d-\w+-(?:o|a\d)-(.+)', c['id'])
					if key == 'girlBoard': img, slot = '%s_%s_%s_s_a_1' % (no, romaji, form.lower()), 'BOARD'
					else: img, slot = '%s_%s_%s_%s' % (no, romaji, form.lower(), m[1].replace('-', '_')), m[1].replace('-', '').upper()
					s = c.get('extraFrom') or ''
					if s: s = re.sub(r're-(\d\d)-\w+-(o|a\d)-(n|s)-(\d)', lambda k: '%s-%s-%s%s' % (k[1], k[2].upper(), k[3].upper(), k[4]), s)
					extras.append(row(c, no, form, slot, img, s))
		megami.append({'no': no, 'name': g['namejp'], 'zh': CC.convert(g['name'].split(' ')[-1]), 'hex': HEX[no], 'desc': ja(g['descjp']), 'descZh': zh(g['desc']), 'forms': forms})

	have = {m['no'] for m in megami}
	n_re = len(cards)
	for g in NA:
		no = g['list'][0]['normal'][0]['id'][:2]
		if no in have: continue
		keys = ['O1', 'O2', 'O3'] if no == '26' else ['O', 'A1', 'AA1'] if no == '16' else ['O', 'A1']
		forms = {}
		for i, l in enumerate(g['list']):
			t = TITLE[no][i] if no == '26' else TITLE[no][i - 1] if i else ''
			forms[keys[i]] = [t, l['namejp'].replace('賴', '頼').replace('來', '来'), CC.convert(l['name'])]
			for k, v in l.items():
				if not isinstance(v, list): continue
				for j, c in enumerate(v):
					if c['id'] in seen or c['id'] == 'Story Board': continue	# 物語ボード沒有卡圖也沒有文字
					seen.add(c['id'])
					n, form, slot, img = na_id(c['id'])
					assert n == no
					main_card = k in ('normal', 'special', 'changenormal', 'changespecial')
					if main_card: assert slot == '%s%d' % ('N' if 'normal' in k else 'S', int(c.get('changeIndex') or j + 1)), c['id']
					src = c.get('extraFrom') or ('22-renri-o-s-4' if slot == 'S4KI' else '')
					if src: src = '-'.join(na_id(src)[:3])
					(cards if main_card else extras).append(row(c, no, form, slot, img, src))
		name = 'イニル' if no == '26' else g['namejp']
		megami.append({'no': no, 'name': name, 'zh': '造物諾倫神' if no == '26' else CC.convert(g['name'].split(' ')[-1]), 'hex': HEX[no], 'desc': ja(g['descjp']), 'descZh': zh(g['desc']), 'classic': True, 'forms': forms})
	order = {'N': 0, 'S': 1}
	form_order = ['O', 'O1', 'O2', 'O3', 'A1', 'A2', 'AA1']
	tail = sorted(cards[n_re:], key=lambda r: (r[0][:2], form_order.index(r[0].split('-')[1]), order[r[0].split('-')[2][0]], r[0]))
	cards[n_re:] = tail

	assert len({r[0] for r in cards + extras}) == len(cards) + len(extras)
	J = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
	out = f"""/*
	桜降る代に決闘を card data (再演 {SEASON}／新幕 {SEASON_NA})
	source: https://github.com/bennyhe/FuruyoniRandom (re/sakura-s1-2.js、sakura-s10-2.js)，數值與卡名對照官網卡表
	built: {datetime.date.today()} ({len(cards)} cards / {len(extras)} extra cards)
	regenerate: python tools/build_card_info.py <sakura-s1-2.js> <sakura-s10-2.js>
	『桜降る代に決闘を』 (C) BakaFire Party / Sekiseiro, Art by TOKIAME
*/

const SEASON = {J(SEASON)};
const SEASON_NA = {J(SEASON_NA)};	// 新幕 (古典戦)

const ID = 0;	// メガミ番號-形態-欄位 (例: 01-A1-N1)
const NAME = 1;
const NAMEZH = 2;
const TYPE = 3;	// 攻撃／行動／付与
const SUB = 4;	// 対応／全力
const RANGE = 5;	// 適正距離 (ユキヒ為傘閉)
const DAMAGE = 6;
const RANGE2 = 7;	// ユキヒ傘開
const DAMAGE2 = 8;
const CAPACITY = 9;	// 納
const GROW = 10;	// 生育 (メグミ)
const COST = 11;	// 消費 (切札)
const TEXT = 12;
const TEXTZH = 13;
const IMG = 14;	// 官網圖檔名 (na_ 開頭在新幕舊官網)
const FROM = 15;	// 追加札：由哪張卡帶來

const IMG_BASE = "https://furuyoni.sekiseiro.com/re/img/cards/";
const IMG_BASE_NA = "https://main-bakafire.ssl-lolipop.jp/furuyoni/na/images/card/cards/";

// forms: 形態 → [稱號, 象徵武器, 象徵武器(中)]；classic: 只有古典戦能用的新幕メガミ
const megamiData = [
{chr(10).join(chr(9) + J(m) + ',' for m in megami)}
];

const cardData = [
{chr(10).join(chr(9) + J(r) + ',' for r in cards)}
];

// 追加札・毒・TransForm 等：不能在眼前構築選，只供查看
const extraData = [
{chr(10).join(chr(9) + J(r) + ',' for r in extras)}
];
"""
	p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'js', 'card_info.js')
	open(p, 'w', encoding='utf8', newline='\n').write(out)
	print(len(megami), 'megami', len(cards), 'cards', len(extras), 'extras')

main(sys.argv[1], sys.argv[2])
