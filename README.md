# YomiFilter

**Japanese-aware incremental search filter for lists and DOM elements.**

ローマ字・かな・漢字のどの入力でも、日本語テキストをインクリメンタルに絞り込むフィルタリングライブラリ。

デモ: https://kotarok.github.io/yomi-filter/

```
"tok"    → 東京都, 栃木県, 鳥取県
"osaka"  → 大阪府
"きょ"   → 京都府, 東京都
"神社"   → 厳島神社, 伏見稲荷大社 …
```

---

## Features

- **ローマ字入力の途中でマッチ** — `"tok"` の段階で東京都が見つかる
- **かな/カナ/漢字すべてに対応** — クエリ・ラベルどちらも形式を問わない
- **長音対応** — `"ma-"` で「マーケティング」にヒット（`ー` ↔ `aa` の正規化）
- **読み仮名の自動取得** — ラベルに読みがない場合は `fetchReading` コールバックで非同期取得、届き次第即フィルター更新
- **DOM モード** — 既存のテーブル・リストに1行で後付け接続
- **依存ゼロ** — 外部ライブラリ不要。`<script>` タグで即使える
- **CommonJS / ブラウザ両対応** — Node.js でのテストも可能

---

## Installation

```html
<!-- Browser (file:// でも動作) -->
<script src="yomi-filter.js"></script>
```

```js
// Node.js / CommonJS
const { YomiFilter } = require('./yomi-filter.js');
```

---

## Quick Start

### データ配列のフィルタリング

```js
const filter = new YomiFilter();

const cities = [
  { name: '東京都',  kana: 'とうきょうと' },
  { name: '大阪府',  kana: 'おおさかふ' },
  { name: '京都府',  kana: 'きょうとふ' },
];

const results = filter.filter(cities, 'tok', item => ({
  label:   item.name,
  reading: item.kana,
}));
// → [{ name: '東京都', kana: 'とうきょうと' }]
//   "tok" → "とk" → candidates にマッチ
```

### DOM への後付け接続

```html
<input id="search" type="text" placeholder="検索…" />

<table id="spots">
  <thead><tr><th>名称</th><th>所在地</th></tr></thead>
  <tbody>
    <tr data-reading="きんかくじ"><td>金閣寺</td><td>京都府</td></tr>
    <tr data-reading="ふじさん">  <td>富士山</td><td>静岡県</td></tr>
    <tr><!-- 読みなし → fetchReading で自動取得 -->
      <td>厳島神社</td><td>広島県</td>
    </tr>
  </tbody>
</table>
```

```js
const filter = new YomiFilter();

filter.connectDOM('#search', '#spots', 'tbody tr', {
  readingAttr:  'data-reading',      // <tr data-reading="..."> から読みを取得
  fetchReading: myFetchYomigana,     // 読みがない行は非同期で取得
});
// これだけで絞り込みが動く
```

---

## API Reference

### `new YomiFilter()`

インスタンスを生成する。状態は持たない。

---

### `filter.match(label, reading, query)`

1件分のマッチ判定を返す。

| 引数 | 型 | 説明 |
|------|----|------|
| `label` | `string` | 表示テキスト（漢字・かな・ローマ字すべて可） |
| `reading` | `string` | かな読み（なければ `''`） |
| `query` | `string` | ユーザー入力 |

**Returns** `boolean`

---

### `filter.matchDetail(label, reading, query)`

マッチ判定に加え、どのパスでマッチしたかのメタデータを返す。
ハイライト表示やデバッグに利用する。

**Returns** `MatchResult`

```ts
type MatchResult = {
  matched:       boolean;
  matchType:     'label' | 'reading' | 'kana_query' | 'romaji_reading' | null;
  kanaQuery?:    string;   // matchType === 'kana_query' のとき
  romajiReading?: string;  // matchType === 'romaji_reading' のとき
};
```

| `matchType` | 意味 |
|-------------|------|
| `'label'` | ラベルに直接マッチ |
| `'reading'` | かな読みに直接マッチ |
| `'kana_query'` | ローマ字→かな変換後に読みにマッチ |
| `'romaji_reading'` | 読みをローマ字化してクエリにマッチ |
| `null` | クエリが空（全件マッチ扱い） |

---

### `filter.filter(items, query, accessor?)`

配列を絞り込む。元の参照・順序を保持したまま返す。

```js
filter.filter(items, query, item => ({
  label:   item.name,
  reading: item.kana ?? '',  // 読みがなければ省略可
}));
// → マッチしたアイテムのみの配列
```

| 引数 | 型 | デフォルト | 説明 |
|------|----|-----------|------|
| `items` | `Array` | — | 絞り込み対象の配列 |
| `query` | `string` | — | 検索クエリ |
| `accessor` | `(item) => { label, reading }` | `item => ({ label: String(item), reading: '' })` | ラベル・読みを取り出す関数 |

---

### `filter.filterWithDetail(items, query, accessor?)`

`filter()` と同じが、各結果に `MatchResult` を付けて返す。

```js
const results = filter.filterWithDetail(items, query, accessor);
// → [{ item, result: MatchResult }, ...]
```

ハイライトや「○件一致」表示の実装に使う。

---

### `filter.connectDOM(inputEl, container, itemSelector, options?)`

`<input>` と既存の DOM リスト/テーブルを接続し、入力に応じて要素を自動で show/hide する。

```js
const ctrl = filter.connectDOM(inputEl, container, itemSelector, options);
```

| 引数 | 型 | 説明 |
|------|----|------|
| `inputEl` | `HTMLElement \| string` | 検索 `<input>` またはその CSS セレクター |
| `container` | `HTMLElement \| string` | リスト/テーブルのコンテナ要素またはセレクター |
| `itemSelector` | `string` | 各アイテムの CSS セレクター（コンテナ内で評価） |

#### Options

| オプション | 型 | デフォルト | 説明 |
|------------|----|-----------|------|
| `labelSelector` | `string` | — | アイテム内のラベル要素セレクター。省略時はアイテム全体の `textContent` |
| `readingSelector` | `string` | — | アイテム内の読み要素セレクター |
| `readingAttr` | `string` | `'data-reading'` | 読みを保持するデータ属性名 |
| `fetchReading` | `async (text) => string \| null` | — | 読みがない要素への非同期取得コールバック。結果はインスタンス内にキャッシュされる |
| `onVisibilityChange` | `(el, visible, result) => void` | `el.hidden = !visible` | 各アイテムの表示切り替え処理。CSS クラスの付け外しなどにカスタマイズ可 |
| `onFilter` | `(visibleCount, totalCount) => void` | — | フィルター完了後のコールバック。件数表示の更新などに使う |

**読みの取得優先順位**: `readingSelector` → `readingAttr` → `fetchReading` → （なし）

#### 戻り値: コントローラー

```js
ctrl.disconnect()     // input イベントを解除してクリーンアップ
ctrl.refresh()        // DOM の変化（動的追加など）を再スキャンして再フェッチ
ctrl.filter(query)    // 検索クエリをセットして手動トリガー
```

#### 使用例

```js
// テーブル行のフィルタリング
const ctrl = filter.connectDOM('#search', '#employee-table', 'tr:not(thead tr)', {
  labelSelector:   'td.name',
  readingSelector: 'td.yomi',
  fetchReading:    fetchYomigana,
  onFilter: (visible, total) => {
    document.getElementById('count').textContent = `${visible} / ${total} 件`;
  },
});

// <ruby> タグから読みを取る場合
filter.connectDOM('#search', '.product-list', '.product', {
  labelSelector:   'h3',
  readingSelector: 'ruby rt',
});

// CSS クラスで表示切り替え（display:none 以外の実装）
filter.connectDOM('#search', '#list', 'li', {
  onVisibilityChange: (el, visible) => el.classList.toggle('is-hidden', !visible),
});
```

---

### `YomiFilter.domAccessor(options?)` *(static)*

DOM 要素からラベル・読みを取り出す accessor 関数を生成する。
`filter()` / `filterWithDetail()` と組み合わせて使う低レベル API。

```js
const accessor = YomiFilter.domAccessor({
  labelSelector:   'td.name',
  readingSelector: 'td.yomi',
  readingAttr:     'data-reading',
});

const items = [...container.querySelectorAll('tr')];
const results = filter.filterWithDetail(items, query, accessor);
results.forEach(({ item: el, result }) => { el.hidden = !result.matched; });
```

---

## Utility Functions

### `romajiToHiragana(romaji, options?)`

ローマ字 → ひらがな変換。

```js
romajiToHiragana('tokyo')            // → "ときょ"
romajiToHiragana('kinkakuji')        // → "きんかくじ"
romajiToHiragana('tok', { partial: true })  // → "とk"（末尾の不完全なローマ字を保持）
```

| オプション | デフォルト | 説明 |
|------------|-----------|------|
| `partial` | `false` | `true` にすると末尾の未確定ローマ字（`n`、子音など）を変換せず残す |

### `kanaToRomaji(kana)`

かな → 簡略ローマ字変換。長音を縮約する。

```js
kanaToRomaji('とうきょうと')   // → "tokyo"
kanaToRomaji('おおさかふ')    // → "osaka"
kanaToRomaji('しゅうまい')    // → "shumai"
```

---

## How Matching Works

クエリに対して以下の順序でマッチを試み、最初に成功した時点で返す。

```
1. ラベルへの直接部分一致（大文字小文字・カタカナ/ひらがな正規化）
2. かな読みへの直接部分一致（長音符正規化を含む）
3. ローマ字→かな変換 → ラベルに部分一致
4. ローマ字→かな変換 → かな読みに部分一致
5. かな読みをローマ字化 → クエリに部分一致
```

### ローマ字→かな変換の展開

入力途中のローマ字（例: `"tok"`）は複数のかな候補に展開される。

```
"tok" → "とk"（部分変換）
       → 末尾 "k" を展開 → ["とか", "とき", "とく", "とけ", "とこ",
                             "とか゛", "とっか", "とっき", …]
```

この候補群が読み（`"とうきょうと"`）に部分一致するかを検査する。

### 長音の正規化

`ー`（長音符）は直前の母音に展開される。クエリ・ラベル・読みのすべてに適用。

```
"まーけ"  →  "まあけ"
"けーき"  →  "けえき"
"ma-"    →  romajiToHiragana → "まー" → "まあ"
```

### ローマ字化によるマッチ（パス 5）

クエリ `"tokyo"` は読み `"とうきょうと"` → ローマ字化 `"tokyo"` と一致する。
長音の表記ゆれ（`おう` / `おお` → どちらも `"o"`）もこのパスで吸収する。

---

## License

MIT
