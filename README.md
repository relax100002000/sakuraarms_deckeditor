# sakuraarms_deckeditor

『桜降る代に決闘を』再演＋新幕（ふるよに／散櫻亂武／Sakura Arms）的組牌器，以 WIXOSS_deckeditor 系列為基礎改寫。**非官方**愛好者工具，非營利。

## 使用方式
用瀏覽器開啟 `index.html`（電腦版組牌）或 `search/index.html`（手機友善，可安裝成 App）。兩頁共用 Deck List 與註解（卡圖從官網讀取，需要連網；讀不到時改用文字卡）。

1. 右上選 2 柱メガミ：點名字＝原版，點象徵武器＝指定形態（O／A1／A2）
2. 「眼前構築」列出兩柱可選的卡（通常 22 張），點一下加入，再點一下移出：通常札 7＋切札 3
3. 切換形態時，兩個形態共通的卡會留在牌組裡，不能用的會移出並提示

- 「全部卡片搜尋」：依メガミ、形態、種類、適正距離、消費、納、效果關鍵字與日文／中文全文搜尋；點還沒選的メガミ的卡會順便選上該メガミ
- 間合長條圖：牌組裡的攻撃卡在各距離能打到的張數（傘開、傘閉都算，不計距離擴大等效果）
- 賽制切換：完全戦（再演全部）／起源戦（再演的原版）／古典戦（完全戦＋再演沒有的新幕メガミ）；讀入的牌組不符目前賽制時會自動切換
- 效果文字日文／中文切換
- 編輯中的牌組會自動保留；Deck List 可存多副；Deck Code 可匯出、匯入，也能貼上每行一張的卡名清單
- 滑鼠移到卡片上顯示大圖，按住 ALT 鎖定預覽

## 搜尋頁語法
`m:`メガミ `f:`形態 `t:`種類 `s:`副類別 `z:`通常札／切札 `k:`效果關鍵字；`間合:4`＝適正距離包含 4；`消費`、`納` 可用 `= > >= < <= !=`。空格＝且，`-` 開頭＝排除，`"片語"`。日文、中文都能搜。
例：`m:ユリナ t:攻撃 間合:4`、`z:切札 消費<=2 s:対応`

更新檔案後要把 `search/sw.js` 的 `CACHE` 版本往上加。

## 規則
- 選番號不同的 2 柱（原版與アナザー版番號相同，不能同時選），從 22 張中選通常札 7、切札 3，每張限 1 張
- 『合奏』是サイネ『第二章』與トコヨ『旅芸人』共用的一張卡，同時選這兩柱時可選的卡為 21 張
- 禁止卡：2026 年 12 月改定時完全戦、古典戦皆無。之後的改定請看[官方規則頁](https://furuyoni.sekiseiro.com/re/rules/)，本工具目前沒有禁卡功能
- ヤツハ的兩個アナザー版（『完全態』『自我』）會拿掉原版的 4 張切札，只有自己的 1 張切札（新幕總合規則附則）
- 再演已有的メガミ在古典戦也用再演的卡片內容。官方允許拿新幕的實體卡代用，不影響本工具

## 檔案
- `js/card_info.js`：卡片資料（由 `tools/build_card_info.py` 產生，勿手改）
- `js/common.js`：兩頁共用的卡池、規則、卡圖、Deck Code 解析
- `js/function.js`：`index.html` 專用；`search/app.js`：搜尋頁專用

## 資料
- 再演シーズン1-2：15 柱 35 形態、223 張卡＋追加札等 30 種
- 新幕シーズン10-2（古典戦用）：11 柱 18 形態、146 張卡＋追加札等 53 種
- 卡片文字與中文翻譯：[FuruyoniRandom](https://github.com/bennyhe/FuruyoniRandom)（bennyhe），中文以 OpenCC 轉成繁體
- 2026-12-23 與[官網卡表](https://furuyoni.sekiseiro.com/re/cardlist/)核對卡名、種類、適正距離、傷害、納、消費，修正 4 個卡名；新幕的主要卡片則對照[舊官網卡圖](https://main-bakafire.ssl-lolipop.jp/furuyoni/na/card.html)核對適正距離、傷害、納、消費。效果文字與追加札未逐字校對

更新資料（新賽季請先改 `tools/build_card_info.py` 的 `SEASON`）：

```
pip install opencc-python-reimplemented
python tools/build_card_info.py sakura-s1-2.js sakura-s10-2.js
```

## 出典
『桜降る代に決闘を』 https://furuyoni.sekiseiro.com/

ふるよに再演コモンズ/BakaFire,TOKIAME https://furuyoni.sekiseiro.com/re/add-contents/commons/

卡圖外連官網（再演）與舊官網（新幕），本 repo 不含卡圖。

## Release note
20261223 v1.01
1. search/ 卡片搜尋頁：卡片詳細頁可左右滑切換上一張／下一張(往左滑＝下一張、往右滑＝上一張；短距離、上下或斜向滑動不會切換)

20261223 v1.00
1. First release.
2. 完全戦、起源戦、古典戦
3. search/：手機版卡片搜尋＋組牌
